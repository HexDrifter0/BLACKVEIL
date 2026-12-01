import { readJsonRequestBody, RequestBodyTooLargeError } from "./request-body.ts";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

async function expectError(
  operation: () => Promise<unknown>,
  expected: new (...args: never[]) => Error,
  message: string,
): Promise<void> {
  try {
    await operation();
  } catch (error) {
    assert(error instanceof expected, message);
    return;
  }
  throw new Error(message);
}

Deno.test("bounded JSON reader accepts a small object", async () => {
  const request = new Request("https://example.test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ indicator: "8.8.8.8" }),
  });
  const value = await readJsonRequestBody(request, 4096);
  assert(value.indicator === "8.8.8.8", "indicator should be parsed");
});

Deno.test("bounded JSON reader rejects a declared oversized body", async () => {
  const request = new Request("https://example.test", {
    method: "POST",
    headers: { "content-length": "4097" },
    body: "x".repeat(4097),
  });
  await expectError(
    () => readJsonRequestBody(request, 4096),
    RequestBodyTooLargeError,
    "declared oversized body should be rejected",
  );
});

Deno.test("bounded JSON reader enforces the limit while streaming", async () => {
  const bytes = new TextEncoder().encode("x".repeat(4097));
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  const request = new Request("https://example.test", { method: "POST", body });
  await expectError(
    () => readJsonRequestBody(request, 4096),
    RequestBodyTooLargeError,
    "streamed oversized body should be rejected",
  );
});

Deno.test("bounded JSON reader rejects invalid JSON and non-object payloads", async () => {
  for (const body of ["{", "null", "[]", '"indicator"']) {
    const request = new Request("https://example.test", { method: "POST", body });
    await expectError(
      () => readJsonRequestBody(request, 4096),
      Error,
      "invalid JSON or non-object payload should be rejected",
    );
  }
});
