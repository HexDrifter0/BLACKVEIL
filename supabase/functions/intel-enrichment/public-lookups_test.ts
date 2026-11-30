import { getPublicDnsQueryUrl } from "../../../src/lib/public-lookups.ts";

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
