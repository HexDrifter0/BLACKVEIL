import {
  classifyIndicator,
  isPublicDomain,
  isPublicIPv4,
  isPublicIndicator,
  getPublicRdapUrl,
} from "./indicator.ts";
import { getPublicRdapUrl as getPublicRdapUrlFromFrontend } from "../../../src/lib/indicator.ts";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

Deno.test("classifies supported IPv4, domains and file hashes", () => {
  assert(classifyIndicator("8.8.8.8") === "ip", "public IPv4 should classify");
  assert(classifyIndicator("example.org") === "domain", "domain should classify");
  assert(classifyIndicator("d41d8cd98f00b204e9800998ecf8427e") === "hash", "MD5 should classify");
  assert(classifyIndicator("not an indicator") === null, "invalid values should not classify");
});

Deno.test("rejects private, loopback, link-local, CGNAT and reserved IPv4", () => {
  const blocked = [
    "0.1.2.3",
    "10.0.0.1",
    "100.64.0.1",
    "127.0.0.1",
    "169.254.1.1",
    "172.16.0.1",
    "172.31.255.254",
    "192.0.0.8",
    "192.0.2.10",
    "192.88.99.1",
    "192.168.1.1",
    "198.18.0.1",
    "198.51.100.10",
    "203.0.113.10",
    "224.0.0.1",
    "240.0.0.1",
    "255.255.255.255",
  ];

  for (const address of blocked) {
    assert(!isPublicIPv4(address), `${address} must not be sent to external providers`);
  }
});

Deno.test("allows globally routable IPv4", () => {
  for (const address of ["1.1.1.1", "8.8.8.8", "93.184.216.34", "203.0.114.1"]) {
    assert(isPublicIPv4(address), `${address} should be accepted`);
  }
});

Deno.test("rejects ambiguous non-canonical IPv4 notation", () => {
  for (const address of ["0177.0.0.1", "001.002.003.004", "000.0.0.0"]) {
    assert(classifyIndicator(address) === null, `${address} must not be interpreted as canonical IPv4`);
    assert(getPublicRdapUrl(address) === null, `${address} must not produce an RDAP URL`);
  }
});

Deno.test("rejects local and special-use domain suffixes", () => {
  const blocked = [
    "printer.local",
    "api.internal",
    "service.test",
    "example",
    "example.example",
    "host.invalid",
    "router.home.arpa",
    "8.8.8.8.in-addr.arpa",
    "2001-db8.ip6.arpa",
    "service.alt",
    "device.lan",
    "intranet.corp",
    "hidden.onion",
    "localhost",
    "anything.localhost",
  ];

  for (const domain of blocked) {
    assert(!isPublicDomain(domain), `${domain} must not be sent to external providers`);
  }
});

Deno.test("allows public DNS domains and hashes", () => {
  assert(isPublicDomain("example.com"), "public domain should be accepted");
  assert(isPublicDomain("security.example.org"), "subdomain should be accepted");
  assert(isPublicIndicator("d41d8cd98f00b204e9800998ecf8427e", "hash"), "hash should be accepted");
});

Deno.test("constructs RDAP URLs only for public IPv4 addresses and domains", () => {
  assert(getPublicRdapUrl("8.8.8.8") === "https://rdap.org/ip/8.8.8.8", "public IPv4 should produce an RDAP URL");
  assert(getPublicRdapUrl("example.com") === "https://rdap.org/domain/example.com", "public domain should produce an RDAP URL");

  for (const value of ["192.168.1.1", "127.0.0.1", "printer.local", "service.internal", "d41d8cd98f00b204e9800998ecf8427e"]) {
    assert(getPublicRdapUrl(value) === null, `${value} must not produce an external RDAP URL`);
  }
});

Deno.test("frontend and Edge Function resolve the same shared indicator policy", () => {
  assert(
    getPublicRdapUrl === getPublicRdapUrlFromFrontend,
    "frontend and Edge Function must use the same _shared module implementation",
  );
});
