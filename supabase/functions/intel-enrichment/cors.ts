const DEFAULT_ALLOWED_ORIGINS = [
  "https://hexdrifter0.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
] as const;

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

function normalizeOrigin(value: string): string | null {
  const candidate = value.trim();
  if (!candidate || candidate === "*") return null;

  try {
    const url = new URL(candidate);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) return null;
    if (url.username || url.password) return null;
    if (url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Exact browser origins allowed to call the authenticated enrichment endpoint.
 * Set BLACKVEIL_ALLOWED_ORIGINS to a comma-separated list to replace the defaults.
 * A configured empty value intentionally denies all browser origins.
 */
export function getAllowedOrigins(configured?: string): Set<string> {
  const entries = configured === undefined
    ? DEFAULT_ALLOWED_ORIGINS
    : configured.split(",");

  return new Set(
    entries
      .map(normalizeOrigin)
      .filter((origin): origin is string => origin !== null),
  );
}

/**
 * Requests without an Origin header are non-browser/server-to-server calls and
 * do not need CORS. The literal "null" origin is never trusted.
 */
export function isAllowedOrigin(origin: string | null, configured?: string): boolean {
  if (origin === null) return true;
  const normalized = normalizeOrigin(origin);
  return normalized !== null && normalized === origin && getAllowedOrigins(configured).has(normalized);
}

export function buildCorsHeaders(origin: string | null, configured?: string): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    "Vary": "Origin",
  });

  if (origin !== null && isAllowedOrigin(origin, configured)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }

  return headers;
}
