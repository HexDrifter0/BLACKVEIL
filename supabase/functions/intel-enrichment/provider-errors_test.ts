import { safeProviderErrorCode } from "./provider-errors.ts";

function assertEqual(actual: string, expected: string, message: string): void {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

Deno.test("provider network errors never expose credential-bearing URLs", () => {
  const secretUrl = "https://api.shodan.io/shodan/host/8.8.8.8?key=do-not-leak";
  assertEqual(
    safeProviderErrorCode(new TypeError(`fetch failed for ${secretUrl}`)),
    "provider_error",
    "fetch errors should be reduced to a fixed code",
  );
  assertEqual(
    safeProviderErrorCode(new Error(`connection failed for ${secretUrl}`)),
    "provider_error",
    "arbitrary runtime messages should not be returned",
  );
});

Deno.test("provider HTTP status and timeout errors remain actionable without raw messages", () => {
  assertEqual(
    safeProviderErrorCode(new Error("Provider HTTP 401")),
    "provider_http_401",
    "HTTP status should be preserved as a safe code",
  );
  assertEqual(
    safeProviderErrorCode(new DOMException("request timed out", "TimeoutError")),
    "provider_timeout",
    "timeouts should have a stable safe code",
  );
  assertEqual(
    safeProviderErrorCode("unexpected rejection"),
    "provider_error",
    "non-Error rejections should be handled safely",
  );
});
