import {
  ProviderResponseInvalidJsonError,
  ProviderResponseTooLargeError,
  requestProviderJson,
} from "./provider-response.ts";
import { safeProviderErrorCode } from "./provider-errors.ts";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

Deno.test("provider JSON reader accepts bounded successful responses", async () => {
  const fetcher: typeof fetch = async () => new Response('{"status":"ok"}');
  const data = await requestProviderJson<{ status: string }>(
    "https://api.shodan.io/data",
    {},
    { fetcher, maxBytes: 64 },
  );
  assert(data.status === "ok", "provider JSON should be parsed");
});

Deno.test("provider JSON reader rejects declared and streamed oversized bodies", async () => {
  const declared: typeof fetch = async () => new Response('{"ok":true}', {
    headers: { "content-length": "128" },
  });
  let declaredRejected = false;
  try {
    await requestProviderJson("https://api.shodan.io/data", {}, { fetcher: declared, maxBytes: 16 });
  } catch (error) {
    declaredRejected = error instanceof ProviderResponseTooLargeError;
  }
  assert(declaredRejected, "declared oversized provider bodies must be rejected");

  const streamed: typeof fetch = async () => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"data":"'));
      controller.enqueue(new TextEncoder().encode("x".repeat(64) + '"}'));
      controller.close();
    },
  }));
  let streamedRejected = false;
  try {
    await requestProviderJson("https://api.shodan.io/data", {}, { fetcher: streamed, maxBytes: 24 });
  } catch (error) {
    streamedRejected = error instanceof ProviderResponseTooLargeError;
  }
  assert(streamedRejected, "streamed oversized provider bodies must be cancelled and rejected");
});

Deno.test("provider JSON reader checks HTTP status without parsing error bodies", async () => {
  let cancelled = false;
  const fetcher: typeof fetch = async () => new Response(new ReadableStream<Uint8Array>({
    cancel() { cancelled = true; },
  }), { status: 503 });
  let code = "";
  try {
    await requestProviderJson("https://api.shodan.io/data", {}, { fetcher });
  } catch (error) {
    code = safeProviderErrorCode(error);
  }
  assert(code === "provider_http_503", "HTTP errors should retain only a safe status code");
  assert(cancelled, "error response bodies should be cancelled without parsing");
});

Deno.test("provider JSON reader rejects invalid JSON and redacts network failures", async () => {
  const malformed: typeof fetch = async () => new Response("{");
  let invalidJson = false;
  try {
    await requestProviderJson("https://api.shodan.io/data", {}, { fetcher: malformed });
  } catch (error) {
    invalidJson = error instanceof ProviderResponseInvalidJsonError
      && safeProviderErrorCode(error) === "provider_invalid_json";
  }
  assert(invalidJson, "invalid provider JSON should produce a safe code");

  const secretUrl = "https://api.shodan.io/data?key=do-not-leak";
  const failed: typeof fetch = async () => { throw new TypeError("fetch failed for " + secretUrl); };
  let safeCode = "";
  try {
    await requestProviderJson(secretUrl, {}, { fetcher: failed });
  } catch (error) {
    safeCode = safeProviderErrorCode(error);
  }
  assert(safeCode === "provider_error", "raw provider URLs must never be exposed");
});

Deno.test("provider JSON reader aborts requests after its configured timeout", async () => {
  const stalled: typeof fetch = (_input, init) => new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
  });
  let code = "";
  try {
    await requestProviderJson("https://api.shodan.io/data", {}, { fetcher: stalled, timeoutMs: 5 });
  } catch (error) {
    code = safeProviderErrorCode(error);
  }
  assert(code === "provider_timeout", "stalled provider requests should produce a safe timeout code");
});


Deno.test("declared oversized provider responses are cancelled before body parsing", async () => {
  let cancelled = false;
  const fetcher: typeof fetch = async () => new Response(new ReadableStream<Uint8Array>({
    cancel() { cancelled = true; },
  }), {
    headers: { "content-length": "4096" },
  });
  let rejected = false;
  try {
    await requestProviderJson("https://api.shodan.io/data", {}, { fetcher, maxBytes: 32 });
  } catch (error) {
    rejected = error instanceof ProviderResponseTooLargeError;
  }
  assert(rejected, "declared oversized response should be rejected");
  assert(cancelled, "declared oversized response body should be cancelled before parsing");
});


Deno.test("provider request helper rejects unapproved or non-HTTPS origins before egress", async () => {
  let called = false;
  const fetcher: typeof fetch = async () => {
    called = true;
    return new Response('{"ok":true}');
  };
  for (const url of ["https://attacker.example/data", "http://api.shodan.io/data", "not-a-url"]) {
    let code = "";
    try {
      await requestProviderJson(url, {}, { fetcher });
    } catch (error) {
      code = safeProviderErrorCode(error);
    }
    assert(code === "provider_origin_not_allowed", "unapproved origins must be blocked with a safe code");
  }
  assert(!called, "unapproved URLs must be rejected before fetch");
});

Deno.test("provider requests reject redirects instead of following them", async () => {
  let redirectMode: RequestRedirect | undefined;
  const fetcher: typeof fetch = async (_input, init) => {
    redirectMode = init?.redirect;
    return new Response("redirect blocked", { status: 302 });
  };
  let code = "";
  try {
    await requestProviderJson("https://api.shodan.io/data", {}, { fetcher });
  } catch (error) {
    code = safeProviderErrorCode(error);
  }
  assert(redirectMode === "error", "provider requests must not follow redirects");
  assert(code === "provider_http_302", "redirect responses should be treated as non-success HTTP responses");
});
