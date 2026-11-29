export type IndicatorKind = "ip" | "domain" | "hash";

const INTERNAL_DOMAIN_SUFFIXES = [
  "localhost",
  "local",
  "internal",
  "test",
  "example",
  "invalid",
  "home.arpa",
  "arpa",
  "alt",
  "lan",
  "corp",
  "onion",
];

export function classifyIndicator(value: string): IndicatorKind | null {
  const normalized = value.trim().toLowerCase();
  const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/;
  if (ipv4.test(normalized)) {
    const octets = normalized.split(".").map(Number);
    return octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)
      ? "ip"
      : null;
  }

  if (/^(?:[a-f0-9]{32}|[a-f0-9]{40}|[a-f0-9]{64})$/i.test(normalized)) {
    return "hash";
  }

  if (
    normalized.length <= 253 &&
    /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(normalized)
  ) {
    return "domain";
  }

  return null;
}

/**
 * Conservative deny-list for IPv4 special-purpose ranges.
 * These indicators must not be disclosed to external threat-intelligence providers.
 */
export function isPublicIPv4(value: string): boolean {
  const kind = classifyIndicator(value);
  if (kind !== "ip") return false;

  const [a, b, c] = value.trim().split(".").map(Number);

  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224
  );
}

export function isPublicDomain(value: string): boolean {
  const normalized = value.trim().toLowerCase().replace(/\.$/, "");
  const kind = classifyIndicator(normalized);
  if (kind !== "domain") return false;

  return !INTERNAL_DOMAIN_SUFFIXES.some(
    (suffix) => normalized === suffix || normalized.endsWith("." + suffix),
  );
}

export function isPublicIndicator(value: string, kind: IndicatorKind): boolean {
  if (kind === "ip") return isPublicIPv4(value);
  if (kind === "domain") return isPublicDomain(value);
  return kind === "hash";
}

/**
 * Return an RDAP URL only for a validated, globally routable IPv4 address or
 * public DNS name. Callers must treat null as a hard no-egress decision.
 */
export function getPublicRdapUrl(value: string): string | null {
  const normalized = value.trim().toLowerCase();
  const kind = classifyIndicator(normalized);
  if (kind !== "ip" && kind !== "domain") return null;
  if (!isPublicIndicator(normalized, kind)) return null;

  const resource = kind === "ip" ? "ip" : "domain";
  return `https://rdap.org/${resource}/${encodeURIComponent(normalized)}`;
}
