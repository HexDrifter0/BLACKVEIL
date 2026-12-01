# BLACKVEIL — Internet operations and integrations

## What is internet-connected today

The **Internet intelligence** workspace sends live requests from the browser to public data providers:

| Capability | Provider | Mode | Credentials |
|---|---|---|---|
| DNS A/AAAA/MX/TXT/NS/CNAME/CAA/SOA | Cloudflare DNS-over-HTTPS | Public lookup | No |
| IP/domain registration and allocation | RDAP bootstrap service | Public lookup | No |
| Certificate Transparency search | crt.sh | Public dataset lookup | No |
| CVE keyword search | NIST NVD API 2.0 | Public dataset lookup | No |

These lookups retrieve current information from external services. Provider availability, browser CORS policy, quotas and rate limits apply. A successful lookup is not a vulnerability verdict.

## Why some utilities remain local

Hashing files, Base64 conversion, regex testing, JWT decoding and password-strength estimation are intentionally local. Sending file contents, tokens or passwords to a third-party server would create an unnecessary data-exposure risk. Local execution is the correct security property for these functions, not a missing Internet feature.

Tools that need to contact a remote target (for example, HTTP assessment) must use a backend or an installed agent. A browser-only app cannot reliably inspect arbitrary remote services because of CORS, network isolation and browser security boundaries.

## Credentialed internet intelligence providers

The UI identifies the next provider integrations:

- **Shodan** — host/service banner lookups via the official API.
- **Censys** — host, service and certificate lookups via the official API.
- **VirusTotal / AbuseIPDB** — reputation context for IPs, domains, URLs and file hashes.

Do not put provider secrets in Vite variables or browser storage. These services must be called through an authenticated backend that keeps API credentials server-side, checks the signed-in user's permissions, applies provider quotas, and records audit events.

Official API documentation:
- Shodan: https://developer.shodan.io/api
- Censys: https://search.censys.io/api
- VirusTotal: https://docs.virustotal.com/reference/overview
- AbuseIPDB: https://docs.abuseipdb.com/

## Active Internet assessment

BLACKVEIL does not yet claim to run a remote Nmap/Nuclei/ZAP scan from GitHub Pages. A real active assessment engine requires a separately deployed worker (container/VM), not just a React component.

The planned worker must enforce all of the following before sending packets or HTTP requests:

1. A signed-in user and a server-validated Supabase access token.
2. A specific asset record owned by that user.
3. Explicit written authorization, an expiry, and an exact target allowlist.
4. DNS resolution and rejection of loopback, private, link-local, multicast and cloud metadata addresses.
5. A fixed, non-destructive scan profile, request/time limits, concurrency limits and cancellation.
6. A durable job/audit record, bounded output, and no arbitrary shell, template upload or user-supplied command execution.
7. No stealth, credential theft, persistence, destructive exploitation, denial-of-service or lateral movement.

### Scanner choices

- **OWASP ZAP Automation Framework** for authenticated web-application testing, with passive baseline checks first. Active scanning is only enabled for an explicitly authorized staging target and a reviewed policy.
- **Nuclei** for a curated allowlist of non-intrusive HTTP/TLS/DNS misconfiguration and exposure templates. Exclude fuzzing, brute force, DoS and intrusive/exploit templates; enforce a conservative rate limit.

Official references:
- ZAP Automation Framework: https://www.zaproxy.org/docs/automate/automation-framework/
- ZAP API and authorization warning: https://www.zaproxy.org/docs/api/
- Nuclei rate limits and template operation: https://github.com/projectdiscovery/nuclei-docs/blob/main/docs/nuclei/get-started.md

## Deployment prerequisites still outstanding

The GitHub Pages site is a static frontend. To make credentialed providers and active scans operational, BLACKVEIL still needs:

- A dedicated Supabase project selected and configured for authentication/database.
- Server-side secrets for each provider integration.
- A deployed API/worker service with HTTPS, authentication, rate limits and audit logs.
- A real enrollment flow for endpoint agents if local network/device inspection is required.

Until those are deployed, the UI must continue to label these integrations as requiring server configuration. Never present a placeholder or a successful frontend build as proof that an external integration is live.


## Browser toolbox disclosure and scope

- DNS resolver queries send the validated domain and record type to Cloudflare DNS-over-HTTPS. Obvious local/special-use names and private/reserved IPv4 literals are blocked; syntactically public-looking subdomains may still be internal or sensitive, which cannot be inferred from syntax alone. Do not query internal/customer names. IPv4 literals must use canonical dotted-decimal notation; ambiguous leading-zero forms are rejected.
- RDAP lookup sends a validated public IPv4 address or DNS name to rdap.org. Private, reserved and local-only indicators are rejected before egress; do not query confidential subdomains or customer names under public suffixes.
- CVE search sends its search terms to the public NVD API; never enter confidential project, customer or incident data.
- HTTP headers audit is intentionally unavailable until a scoped backend or paired agent can enforce authorization, DNS/IP validation and redirect controls. A browser-only fetch cannot reliably pin DNS resolution or guarantee isolation from private-network destinations.


## Edge Function request boundary

- The PR #11 implementation accepts JSON request bodies up to 4,096 bytes. It checks `Content-Length` early and enforces the same limit while streaming, so a missing or dishonest header cannot bypass the cap.
- Oversized bodies return HTTP 413; malformed JSON and non-object payloads return HTTP 400. This bounds parsing before quota/provider work.
- This is branch-only until PR #11 is approved and deployed; the hosted `intel-enrichment` version 6 does not yet have this limit.


## Browser public-lookup resource limits

All browser requests to the fixed public DNS, RDAP, Certificate Transparency and NVD providers use the shared `fetchPublicJson` helper:

- 10-second request/body timeout by default.
- 512 KiB maximum streamed response by default; Certificate Transparency uses a 1 MiB cap because certificate lists can be larger.
- Rejects an oversized `Content-Length` before reading and enforces the same limit while streaming, so missing or incorrect length headers do not bypass the cap.
- Cancels oversized responses and aborts stalled requests.
- Replaces raw fetch/runtime errors with stable codes before displaying them, avoiding accidental echo of provider URLs or query values.

These limits protect the browser from stalled or unexpectedly large public-provider responses. They do not make a public lookup private: the validated domain, IP or search term is still sent to the named provider when the user explicitly runs the lookup.


## Edge Function provider response limits

The authenticated intel-enrichment Edge Function uses a shared bounded provider-response reader for Shodan, Censys, AbuseIPDB and VirusTotal:

- 9-second timeout per provider request.
- 512 KiB maximum response body by default.
- Rejects an oversized Content-Length before reading and enforces the same limit while streaming.
- Cancels non-success and oversized response bodies without parsing them.
- Rejects invalid JSON and maps oversized/invalid/timeout/HTTP failures to fixed safe codes; raw provider URLs, credentials and response bodies are not returned in error messages.

This is separate from the 4,096-byte inbound request-body cap. Both limits are branch-only until PR #11 is approved and deployed.


The server-side provider helper also enforces an exact HTTPS origin allow-list (api.shodan.io, api.platform.censys.io, api.abuseipdb.com and www.virustotal.com). Requests to other origins are rejected before network access, and redirects are disabled so a provider response cannot redirect the Edge Function to an unapproved destination.
