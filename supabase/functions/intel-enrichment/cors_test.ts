import {
  buildCorsHeaders,
  getAllowedOrigins,
  isAllowedOrigin,
} from "./cors.ts";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

Deno.test("allows only the documented production and local development origins by default", () => {
  assert(isAllowedOrigin("https://hexdrifter0.github.io"), "GitHub Pages origin should be allowed");
  assert(isAllowedOrigin("http://localhost:5173"), "localhost development origin should be allowed");
  assert(isAllowedOrigin("http://127.0.0.1:5173"), "loopback development origin should be allowed");
  assert(!isAllowedOrigin("https://attacker.example"), "unlisted origin must be rejected");
  assert(!isAllowedOrigin("null"), "opaque null origin must be rejected");
});

Deno.test("configured origins replace defaults and reject wildcard or malformed entries", () => {
  const allowed = getAllowedOrigins("https://console.example.com, *, file:///tmp, https://bad.example/path");
  assert(allowed.size === 1, "only one valid exact HTTPS origin should remain");
  assert(isAllowedOrigin("https://console.example.com", "https://console.example.com"), "configured origin should be allowed");
  assert(!isAllowedOrigin("https://hexdrifter0.github.io", "https://console.example.com"), "defaults must not bypass an explicit allow-list");
  assert(!isAllowedOrigin("https://attacker.example", "https://console.example.com"), "unlisted configured origin must be rejected");
});

Deno.test("an explicitly empty allow-list denies every browser origin", () => {
  assert(!isAllowedOrigin("https://hexdrifter0.github.io", ""), "empty configuration should fail closed");
  assert(isAllowedOrigin(null, ""), "server-to-server requests without Origin do not use CORS");
});

Deno.test("CORS headers reflect only an exact allowed origin and vary by Origin", () => {
  const allowed = buildCorsHeaders("https://hexdrifter0.github.io");
  assert(allowed.get("Access-Control-Allow-Origin") === "https://hexdrifter0.github.io", "allowed origin should be reflected exactly");
  assert(allowed.get("Vary") === "Origin", "response should vary by Origin");

  const denied = buildCorsHeaders("https://attacker.example");
  assert(denied.get("Access-Control-Allow-Origin") === null, "unlisted origin must not receive an allow-origin header");

  const server = buildCorsHeaders(null);
  assert(server.get("Access-Control-Allow-Origin") === null, "server-to-server response must not emit a browser origin");
});
