import { classifyIndicator, isPublicIndicator } from "./indicator.ts";

const DNS_RECORD_TYPES = new Set(["A", "AAAA", "MX", "TXT", "NS", "CNAME"]);

export function getPublicDnsQueryUrl(value: string, recordType: string): string | null {
  const domain = value.trim().toLowerCase().replace(/\.$/, "");
  const type = recordType.trim().toUpperCase();
  const kind = classifyIndicator(domain);

  if (kind !== "domain" || !isPublicIndicator(domain, kind) || !DNS_RECORD_TYPES.has(type)) {
    return null;
  }

  return "https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(domain) + "&type=" + type;
}
