import { fetchPublicJson, formatPublicLookupError, getPublicDnsQueryUrl } from "../../../src/lib/public-lookups.ts";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

Deno.test("public DNS URL builder accepts public domains and normalizes input", () => {
  assert(
    getPublicDnsQueryUrl("EXAMPLE.COM.", "mx") === "https://cloudflare-dns.com/dns-query?name=example.com&type=MX",
    "public domain should produce a normalized MX query",
  );
});

Deno.test("public DNS URL builder rejects local, private, reserved and unsupported inputs", () => {
  for (const value of [
    "localhost",
    "printer.local",
    "api.internal",
    "router.home.arpa",
    "service.alt",
    "hidden.onion",
    "192.168.1.1",
    "127.0.0.1",
    "10.0.0.1",
  ]) {
    assert(getPublicDnsQueryUrl(value, "A") === null, value + " must not be sent to public DNS");
  }

  assert(getPublicDnsQueryUrl("example.com", "ANY") === null, "unsupported record types must be rejected");
});


Deno.test("bounded public JSON fetch accepts a valid response within the byte cap", async () => {
  const fetcher: typeof fetch = async () => new Response('{"ok":true}', {
    headers: { "content-type": "application/json" },
  });
  const result = await fetchPublicJson<{ ok: boolean }>(
    "https://provider.example/data",
    {},
    { fetcher, maxBytes: 32 },
  );
  assert(result.ok, "valid bounded JSON should be parsed");
});

Deno.test("bounded public JSON fetch rejects declared and streamed oversized bodies", async () => {
  const declaredFetcher: typeof fetch = async () => new Response('{"ok":true}', {
    headers: { "content-length": "128" },
  });
  let declaredRejected = false;
  try {
    await fetchPublicJson("https://provider.example/data", {}, { fetcher: declaredFetcher, maxBytes: 16 });
  } catch (error) {
    declaredRejected = error instanceof Error && error.message === "public_lookup_response_too_large";
  }
  assert(declaredRejected, "declared oversized bodies must be rejected before parsing");

  const streamedFetcher: typeof fetch = async () => new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"payload":"'));
        controller.enqueue(new TextEncoder().encode("x".repeat(64) + '"}'));
        controller.close();
      },
    }),
  );
  let streamedRejected = false;
  try {
    await fetchPublicJson("https://provider.example/data", {}, { fetcher: streamedFetcher, maxBytes: 24 });
  } catch (error) {
    streamedRejected = error instanceof Error && error.message === "public_lookup_response_too_large";
  }
  assert(streamedRejected, "streamed oversized bodies must be cancelled and rejected");
});

Deno.test("bounded public JSON fetch applies a timeout and hides raw network URLs", async () => {
  const timeoutFetcher: typeof fetch = (_input, init) => new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
  });
  let timedOut = false;
  try {
    await fetchPublicJson("https://provider.example/data?private=value", {}, {
      fetcher: timeoutFetcher,
      timeoutMs: 5,
    });
  } catch (error) {
    timedOut = error instanceof Error && error.message === "public_lookup_timeout";
  }
  assert(timedOut, "aborted provider requests should produce a stable timeout code");

  const failingFetcher: typeof fetch = async (input) => {
    throw new TypeError("fetch failed for " + String(input));
  };
  let safeFailure = "";
  try {
    await fetchPublicJson("https://provider.example/data?private=value", {}, { fetcher: failingFetcher });
  } catch (error) {
    safeFailure = error instanceof Error ? error.message : "";
  }
  assert(safeFailure === "public_lookup_failed", "raw fetch errors must be replaced with a stable code");
  assert(!formatPublicLookupError(new Error(safeFailure)).includes("private=value"), "UI errors must not echo query values");
});

Deno.test("bounded public JSON fetch rejects malformed JSON and non-success HTTP responses", async () => {
  const malformed: typeof fetch = async () => new Response("{", { status: 200 });
  const unavailable: typeof fetch = async () => new Response("{}", { status: 503 });
  for (const [fetcher, expected] of [[malformed, "public_lookup_invalid_json"], [unavailable, "public_lookup_http_503"]] as const) {
    let actual = "";
    try {
      await fetchPublicJson("https://provider.example/data", {}, { fetcher });
    } catch (error) {
      actual = error instanceof Error ? error.message : "";
    }
    assert(actual === expected, "expected " + expected + ", received " + actual);
  }
});
