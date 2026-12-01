# BLACKVEIL backend setup

## Dedicated backend

BLACKVEIL is connected to its dedicated Supabase project in the Frankfurt region:

- Project ref: `robmzfodqbijekqxrhyd`
- API URL: `https://robmzfodqbijekqxrhyd.supabase.co`
- Browser key: Supabase publishable key (public by design; never use a secret/service-role key in Vite)

The frontend has a public publishable-key fallback so GitHub Pages can connect without a private build secret. You may override it with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (the legacy `VITE_SUPABASE_ANON_KEY` name is also accepted) in GitHub Actions secrets. The database must remain protected by RLS.

## Authentication configuration

In Supabase Dashboard → Authentication → URL Configuration:

- Site URL: `https://hexdrifter0.github.io/BLACKVEIL/`
- Add the exact callback URL above to the redirect allow list.
- For local development, add `http://localhost:5173/BLACKVEIL/`.

Email/password authentication is implemented in the app. Email confirmation and SMTP deliverability depend on the project's Auth settings.

Google, GitHub and Apple buttons call Supabase OAuth, but each provider still requires provider credentials and its callback URL configured in Supabase Dashboard → Authentication → Providers. Do not assume a provider works until a real login round-trip is tested.

The ChatGPT button is deliberately disabled unless `VITE_OPENAI_AUTH_URL` is configured with a valid, approved OAuth authorization URL and a corresponding secure callback implementation. It is not a generic OpenAI login shortcut.

## Database schema

Migration: `supabase/migrations/20261125022608_blackveil_core_workspace.sql`

- `profiles`: account profile and preferences.
- `engagements`: owner-scoped assessment records, explicit authorization and expiry.
- `threat_indicators`: owner-scoped IOC register and enrichment.
- `audit_events`: append-only client event trail (users can read and insert their own events; no update/delete policy).
- `intel_request_events`: private provider rate-limit ledger; RLS denies browser access and only the Edge Function service role can use it.

RLS is enabled on every table. All user data policies scope access to `auth.uid()`. The Supabase security advisor returned no lints immediately after migration.

## Connected app features

- Account registration, login, password recovery and session persistence.
- Profile reads/writes through Supabase.
- Operations engagements synchronize to Supabase for signed-in users; guest records remain in the browser.
- Threat indicators synchronize to Supabase for signed-in users; guest records remain local.
- Engagement creation/deletion and IOC ingestion emit audit events.

## Provider integrations and active scanning

Public DNS, RDAP, Certificate Transparency and NVD lookups are currently performed against public providers.

The authenticated Supabase Edge Function `intel-enrichment` is deployed and called by the Internet Intelligence screen. The connected project currently reports deployed function version **6**.

**Release status:** the atomic quota, audit-failure and private-indicator protections developed in PR #11 are not deployed yet. The active version 6 still uses the original count-then-insert quota check, does not reject private/local indicators before provider requests, and does not inspect the audit insert result. Do not assume those protections are active until the new migration is present in the hosted migration history and the updated function version is verified.

The PR #11 release order is: review and approve the migration, apply it to the intended Supabase project, deploy the matching Edge Function, then verify the deployed function version and exercise authenticated rate-limit/privacy/audit behavior. No release is authorized by this documentation change.

The PR #11 branch also restricts browser CORS to exact origins. Defaults are the documented GitHub Pages origin (`https://hexdrifter0.github.io`) and local Vite origins (`http://localhost:5173` and `http://127.0.0.1:5173`). Set `BLACKVEIL_ALLOWED_ORIGINS` to a comma-separated list of exact origins to replace those defaults; wildcard values are rejected, and an explicitly empty value denies all browser origins. Requests without an `Origin` header remain available for server-to-server use but still require a valid Supabase JWT. CORS is not an authentication or authorization control. The updated Edge Function also writes a `threat_intelligence.enrichment_requested` audit event before making any external provider request, then writes a `threat_intelligence.enriched` completion event with provider statuses. If the start event cannot be persisted, provider egress is not attempted; if the completion event fails, the start event remains and the function returns HTTP 503. The canonical indicator policy also rejects special-use `.arpa` reverse-DNS and `.alt` domains in addition to private/local suffixes. It lives in `supabase/functions/_shared/indicator.ts`; the frontend re-exports it through `src/lib/indicator.ts`, and the Edge Function imports it through its local `indicator.ts` wrapper. Regression tests assert that both import paths resolve to the same module, avoiding policy drift while keeping the Edge Function dependency inside Supabase's documented `_shared` directory.

The deployed function currently supports:
- VirusTotal for IPv4, domains and file hashes.
- Shodan, Censys and AbuseIPDB for IPv4 addresses.
- Supabase Auth JWT verification and authenticated provider enrichment. The hosted version 6 still uses the original count-then-insert quota check and does not reject private indicators, restrict browser origins, or inspect audit insert errors. The atomic quota, privacy filter, exact-origin CORS policy and audit-failure handling are implemented only in PR #11 and are not deployed.
- Server-side API keys only; provider secrets are never returned to the browser.

The function is live, but provider results remain `not_configured` until the following secrets are added in Supabase Dashboard → Edge Functions → Secrets:
- `VIRUSTOTAL_API_KEY`
- `SHODAN_API_KEY`
- `CENSYS_API_TOKEN` (Censys Platform personal access token)
- `ABUSEIPDB_API_KEY`

Never add these keys to GitHub Pages, Vite environment variables, this repository, or chat messages.

**Deployment order for the atomic quota change:** apply the new rate-limit migration to a disposable/test Supabase database, verify the SQL regression workflow, then apply the migration to the intended Supabase project before deploying this Edge Function version. This repository branch does not apply migrations or deploy functions. The current `main` branch still contains the previous count-then-insert implementation until these changes are reviewed and released.

Nmap/Nuclei/ZAP are not running from GitHub Pages. They require a separate hardened worker, target allowlisting, server-side authorization checks, DNS/SSRF controls, resource limits and a deployment target. Do not treat an engagement checkbox or a database record as proof that a scanner has been deployed.

## Local full-stack verification

A disposable Supabase stack is configured in `supabase/config.toml`. It exercises Auth JWT issuance, PostgREST RLS, the service-role-only quota RPC and the JWT-verified `intel-enrichment` Edge Function without touching the hosted project. See [`supabase/LOCAL_TESTING.md`](./supabase/LOCAL_TESTING.md) for local commands and test boundaries. GitHub Actions runs the same integration suite with a pinned Supabase CLI.

## Verification

The existing core migrations were previously reported as applied to the BLACKVEIL Supabase project. The new atomic rate-limit migration in this branch has not been applied to any hosted database. Its SQL behavior is exercised by the disposable PostgreSQL CI workflow; production deployment remains a separate, owner-approved operation. GitHub Actions typecheck/build must also pass after each code change. OAuth providers, email delivery, the public Pages UI and any remote scanner still require end-to-end deployment testing.
