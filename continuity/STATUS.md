# BLACKVEIL — Continuity Status

Last verified: 2026-12-02
Default branch: `main` — `c6452e6f3bee4af39ea4ab2d07338c5306abe63e`

## Latest verified execution — 2026-12-02

PR #11 now has a complete disposable local Supabase integration environment. This validates the checked-in migrations and Edge Function together without linking to or modifying the hosted project.

- Local configuration: `supabase/config.toml`, PostgreSQL 17, Auth, PostgREST and Edge Runtime; `intel-enrichment` retains `verify_jwt = true`.
- Integration runner: `scripts/test-supabase-stack.sh`; workflow: `.github/workflows/supabase-local-stack.yml`; CLI pinned to 3.5.0.
- Full stack run [46773725911](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46773725911): passed.
- App CI [46773725909](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46773725909): passed.
- Supabase regression [46773725931](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46773725931): passed.
- Verified real local Auth JWTs for two users; owner-scoped RLS, second-user isolation, forged-owner rejection and empty anonymous RLS results.
- Verified service_role-only quota RPC, five accepted/sixth rejected, per-user isolation, and no direct REST access to the ledger even as service_role.
- Verified Edge Function JWT, exact-origin CORS, private-indicator rejection, malformed/oversized request handling, and both start/completion audit events.
- Provider API keys were absent; provider responses were `not_configured`, so no third-party provider egress was configured.
- The stack stopped successfully; generated local keys were redacted from diagnostics and the env file was not uploaded.

The first run exposed an incorrect anonymous-read expectation (Supabase returns HTTP 200 with an empty RLS-filtered array). The assertion was corrected to test the actual isolation property; the final full-stack run passed.

**Production remains unchanged:** hosted Supabase still runs `intel-enrichment` version 6 and does not contain PR #11's atomic migration. No hosted migration, deployment, merge or permission change was performed. Issue #9 remains open for the owner-approved hosted release.


## Current repository state

All active changes remain in feature branches and draft PRs. No PR has been merged to `main`. CI success is not a production deployment.

| Workstream | Branch / PR | Verified state | Remaining |
|---|---|---|---|
| Continuity control-plane foundation | `feat/autonomous-continuity-control-plane` / PR #1 | Draft foundation and durable status/handoff docs; CI previously passed: [46082461013](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46082461013) | Review runtime, tests, provider contracts, idempotency and failure recovery; no deployment |
| Local cyber-range boundary guard | `quality/lab-network-boundary-guard` / PR #2 | Resource, privilege and restart guard CI passed: [46322767643](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46322767643) | Local Docker runtime smoke test unavailable; review remaining sandbox hardening |
| Lazy workspace modules and bundle budget | `perf/lazy-load-workspace-modules-main` / PR #6 | CI passed: [45721865606](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/45721865606); initial entry 411.31 kB minified / 120.99 kB gzip; 7/7 lazy chunks | Browser navigation, loading/error recovery and mobile smoke tests |
| Vite security remediation, audit gate, local bind and reproducible install | `chore/dependency-audit-report` / PR #7 | Vite 7.3.8; fail-closed npm audit gate; loopback-only dev/preview; checkout/setup-node v7; lockfile v3 committed; clean `npm ci`, audit, typecheck, build and Compose passed in [46539670559](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46539670559); latest PR CI [46539848774](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46539848774) passed | `main` still uses Vite 7.2.2 until PR #7 is reviewed and merged |
| Truthful workspace status labels | `fix/accurate-workspace-status` / PR #8 | CI passed: [45721530951](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/45721530951) | Browser/UI review |
| Atomic provider rate limiting, indicator privacy and browser egress hardening | `fix/atomic-intel-rate-limit` / PR #11 | Exact-origin CORS, pre-egress audit, bounded 4 KiB JSON body, shared `_shared` validator across Internet Intelligence/IOC/toolbox, DNS/RDAP guards, safe provider error codes, public-lookup disclosures; browser HTTP headers audit disabled pending a scoped backend; latest app CI [46541627464](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627464) and regression CI [46541627393](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627393) passed | Review SQL/function and plan approved release; hosted function remains v6; no deployment; HTTP audit backend tracked in issue #15 |
| Supabase RLS performance tuning | `perf/supabase-rls-index-advisor-fixes` / PR #14 | Expanded authenticated DML isolation tests; PostgreSQL 16 regression [46322397966](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46322397966) and application CI [46322397969](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46322397969) passed | Review migration; no hosted application |

PR #10 (Node 24 action update) was closed as superseded because its changes were incorporated into PR #7. Its branch remains available.

## Live Supabase verification

Connected project: `robmzfodqbijekqxrhyd`, region `eu-central-1`, status `ACTIVE_HEALTHY`.

- Security advisor: no lints.
- Deployed Edge Function `intel-enrichment`: active **version 6**.
- Hosted migration history includes the original rate-limit table/policies/grants but does **not** include PR #11's atomic migration.
- The deployed v6 source still uses count-then-insert, does not reject private indicators and ignores the audit insert result. The live service remains exposed to these original gaps until an owner-approved release.
- PR #11's new code has passed disposable PostgreSQL/Deno CI but is not deployed.

Performance advisor findings:
- Unindexed FK: `certificate_orders.user_id`.
- RLS init-plan warnings on `academy_course_progress` and `certificate_orders`.
- Three multiple-permissive-policy warnings on `profiles`, caused by three specific policies plus a redundant ALL policy.
- Four unused indexes. Do not remove them without representative workload evidence.

PR #14 adds a migration and disposable PostgreSQL tests for these findings. It has not been applied to the hosted project.

## Open issues

- [#3 — Vite security remediation](https://github.com/HexDrifter0/BLACKVEIL/issues/3): PR #7 now contains the exact lockfile v3 and uses `npm ci` in CI/Pages; clean install, audit, typecheck, build and Compose passed. Keep open until PR #7 is reviewed/merged because `main` still declares Vite 7.2.2.
- [#4 — Bundle size and lazy modules](https://github.com/HexDrifter0/BLACKVEIL/issues/4): budget and 7/7 chunk split are verified; browser/mobile smoke tests remain.
- [#9 — Concurrency-safe provider rate limit](https://github.com/HexDrifter0/BLACKVEIL/issues/9): PR #11 includes atomic quota, pre-egress audit, exact-origin CORS, shared indicator guards, safe provider error codes and toolbox DNS/RDAP privacy. Hosted version 6 remains on the old implementation.
- [#12 — Protect main and require verified CI](https://github.com/HexDrifter0/BLACKVEIL/issues/12): GitHub reports `main` unprotected, with protection disabled and no required status checks. No settings were changed.
- [#13 — Supabase RLS/index advisor findings](https://github.com/HexDrifter0/BLACKVEIL/issues/13): addressed in draft PR #14; disposable PostgreSQL regression passed.
- [#15 — Safe HTTP headers audit backend](https://github.com/HexDrifter0/BLACKVEIL/issues/15): browser-only arbitrary URL fetch is disabled; implement only behind a scoped backend with DNS pinning, redirect validation and explicit authorization.

## Previous execution — 2026-11-30 (superseded by 2026-12-01)

PR #11 was extended with an exact-origin CORS policy for the authenticated `intel-enrichment` Edge Function.

- New files: `supabase/functions/intel-enrichment/cors.ts` and `cors_test.ts`.
- Removed wildcard `Access-Control-Allow-Origin: *`.
- Default allowed origins: `https://hexdrifter0.github.io`, `http://localhost:5173`, `http://127.0.0.1:5173`.
- Optional `BLACKVEIL_ALLOWED_ORIGINS` replaces defaults with comma-separated exact origins; wildcard/malformed values are ignored; an explicitly empty value denies browser origins.
- Unknown and opaque `null` origins receive HTTP 403. Requests without Origin remain usable server-to-server but still require a valid Supabase JWT.
- `Vary: Origin` is set; CORS is not treated as authentication.

Verified on PR #11 head `31458c149f2123cbe69b36d4592a2c65e4e9d26d`:
- Application CI [46322173787](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46322173787): success.
- Supabase rate-limit regression [46322173864](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46322173864): success.
- Deno type-check: passed; indicator tests 5/5; CORS tests 4/4; PostgreSQL 16 quota/concurrency/permissions/retention tests passed.

The PR remains draft and unmerged. Hosted Supabase is still on Edge Function version 6; no migration or function deployment has occurred. The exact-origin policy is not active in production until the PR is reviewed and an approved release configures any required origin override.

## Additional verified work — 2026-11-30 (historical)

### PR #14 — Supabase RLS regression
- Expanded PostgreSQL 16 tests to verify owner-scoped INSERT, UPDATE and DELETE behavior, including rejection of cross-owner inserts and ownership changes.
- RLS regression [46322397966](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46322397966) passed.
- Application CI [46322397969](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46322397969) passed.
- Migration remains unapplied to hosted Supabase.

### PR #2 — Local cyber-range hardening
- All lab containers now drop all Linux capabilities and enforce `no-new-privileges:true`; Kali keeps only `NET_RAW`.
- Enforced CPU, memory and PID caps for Juice Shop, WebGoat, Kali and ZAP.
- Disabled automatic restarts for intentionally vulnerable services.
- Extended the CI guard to enforce privilege, resource and restart limits; documented the constraints.
- CI [46322520913](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46322520913) passed.
- Docker Compose normalization and guard passed in CI; local Docker runtime smoke testing was unavailable.

Both PRs remain draft and unmerged. No hosted database changes, deployment, paid services or repository settings were changed.

## PR #11 earlier security pass — 2026-11-30 (superseded by 2026-12-01)

A deeper review found that the Threat Intelligence IOC register had a separate direct RDAP request. It now uses the same public-indicator policy as Internet Intelligence and the Edge Function.

- Canonical policy: `supabase/functions/_shared/indicator.ts`.
- Frontend re-export: `src/lib/indicator.ts`.
- Edge Function re-export: `supabase/functions/intel-enrichment/indicator.ts`.
- Deno tests verify both paths resolve to the same module and that only public IPv4/domain indicators produce RDAP URLs.
- The authenticated Edge Function now uses exact-origin CORS allow-listing; wildcard CORS is removed.
- A `threat_intelligence.enrichment_requested` audit event is persisted before provider egress; if it fails, no external request is made.
- Historical verification at that time used commit `529e4e06771331330615f5397191926f29d0ee04` and PR #11 head `c18f8819f8bf04d21501024e498e94a0e3d7d826` (backend setup documentation). This was superseded by the 2026-12-01 verification recorded below.
- Application CI [46323395222](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395222): passed.
- Supabase regression CI [46323395216](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395216): passed — Deno check, 7/7 indicator/shared-module tests (including `.arpa` and `.alt`), 4/4 CORS tests, PostgreSQL 16 quota/concurrency/grants/retention tests.
- Hosted Supabase remains on Edge Function version 6; migration and function changes are not deployed.

## Environment and safety

- `main` is unprotected according to GitHub branch metadata. Branch protection/rulesets require owner approval and have not been changed.
- No PR has been merged; no hosted Supabase migration, Edge Function deployment, service activation or paid resource creation has occurred.
- No production database, secrets, credentials, billing, repository permissions or protected-branch settings have been changed.
- Builds verify compilation, not live authentication, provider connectivity, agent pairing or browser-level behavior.
- Keep the strict zero-cost constraint. Never merge, deploy, publish, modify permissions/secrets, or perform destructive actions without explicit owner approval.


## Latest execution — 2026-12-01

### PR #7 — reproducible dependencies
- Recovered the exact `package-lock.json` from artifact `15073050403`; verified the downloaded file SHA-256 and exact root manifest match before import.
- Committed lockfile v3 and switched CI, GitHub Pages build and README clean installs to `npm ci`.
- Clean install, `npm audit --audit-level=high` (0 vulnerabilities across 84 audited packages), typecheck, production build and Docker Compose validation passed: [46539670559](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46539670559).
- Latest PR CI passed: [46539848774](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46539848774).
- PR #7 remains draft/unmerged; `main` still uses Vite 7.2.2.

### PR #11 — provider and toolbox egress
- Added fixed safe error codes for provider failures so fetch/runtime messages cannot expose credential-bearing Shodan URLs.
- Capped Edge Function JSON bodies at 4,096 bytes with early Content-Length rejection and a streaming cap; malformed/non-object payloads return 400, oversized bodies 413.
- Added a shared public DNS URL builder for the main toolbox; RDAP uses the shared public-indicator validator. IPv4 inputs use canonical dotted-decimal notation; ambiguous leading-zero forms are rejected.
- Disclosed public lookup destinations and warned that syntactically public-looking subdomains may still be confidential.
- Disabled the browser-only HTTP headers audit and tracked a scoped SSRF-safe backend in issue #15.
- Deno request-body tests 4/4; provider-error tests 2/2; public DNS tests 2/2; indicator/shared-module tests 8/8; CORS tests 4/4.
- Disposable PostgreSQL 16 quota concurrency, per-user isolation, grants and retention tests passed.
- Latest application CI [46541627464](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627464) and Supabase regression [46541627393](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627393) passed.
- Hosted Supabase remains on Edge Function v6; no migration/deployment.

### Remaining release boundaries
- PRs remain draft and unmerged.
- `main` remains unprotected; issue #12 is still owner-action.
- No production migration, Edge Function deployment, secret/permission change, paid service or billing change was performed.
- Public-looking subdomains cannot be classified as internal from syntax alone; users must not submit confidential/customer names to public lookup providers.
- GitHub branch metadata confirms `main` has `protected: false` and protection `enabled: false`; required status-check enforcement is off. The dedicated protection endpoint returned 403 to this integration, so no rules were inspected or changed.


## Follow-up execution — 2026-12-01 (PR #11 head e365120)

### PR #11 — cloud IOC audit and public lookup resource limits
- Added src/lib/audited-mutation.ts with request-before-mutation, failure-event attempt and explicit completion-audit result.
- Applied the helper to cloud IOC ingestion, single delete, delete-all and RDAP enrichment updates. Request-audit failure blocks the mutation; completion-audit failure is shown to the user.
- Cloud deletion now requires an active session. Sign-out/account changes remove stale cloud IOC rows from component state and restore only local browser entries.
- Added shared fetchPublicJson: 10-second timeout, 512 KiB default streamed response cap, 1 MiB Certificate Transparency cap, early Content-Length rejection, streaming enforcement, cancellation and safe error codes.
- Replaced direct browser provider fetches in the Toolbox, Internet Intelligence and Threat Intelligence IOC workspace. Updated INTERNET_OPERATIONS.md.
- Deno regression: audited mutation 4/4; public lookup 6/6; provider errors 2/2; request bodies 4/4; indicators/shared policy 8/8; CORS 4/4. PostgreSQL 16 quota/concurrency/isolation/grants/retention tests passed.
- Application CI [46543572234](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46543572234) passed typecheck, build and Compose validation.
- Supabase regression [46543572108](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46543572108) passed.
- Latest branch head: e365120ce80c614054504f5a6a16faa0447bb1a2.

### Live Supabase recheck
- Project robmzfodqbijekqxrhyd: ACTIVE_HEALTHY, PostgreSQL 17.12.0.000, Frankfurt region.
- Hosted migrations still stop at 20261125023221; atomic migration 20261127010000 is absent.
- intel-enrichment remains version 6 with wildcard CORS, count-then-insert quota, unbounded JSON parsing and unchecked completion-audit insertion. The branch fixes are not live.
- Supabase issue scan still reports two RLS init-plan warnings, three multiple-permissive-profile-policy warnings, one unindexed FK and four unused indexes. PR #14 addresses the first three categories; it remains unapplied. No security findings were returned by the completed security checks.
- No hosted migration, Edge Function deployment or other production mutation was performed.

### Dependency and governance state
- PR #7 has the exact lockfile v3 committed and uses npm ci; clean install, audit (0 vulnerabilities across 84 audited packages), typecheck, build and Compose passed in [46539670559](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46539670559). PR #7 remains draft; main still uses Vite 7.2.2.
- main remains unprotected. Issue #12 still requires owner-approved repository settings.
- No merge, deployment, paid service, secret/permission change, billing change or destructive action occurred.

The UI audit rows are an application activity trail using the authenticated user's append-only insert policy; they are not tamper-proof forensic evidence. Keep high-impact authorization/audit checks server-side.


## Follow-up execution — 2026-12-01 (PR #11 head 796912d)

### Provider response handling
- Added provider-response.ts and routed Shodan, Censys, AbuseIPDB and VirusTotal through it.
- 9-second per-provider timeout; 512 KiB default response cap; early Content-Length rejection and streamed cap; oversized/non-success bodies are cancelled without parsing.
- Invalid JSON, oversized bodies, HTTP status and timeouts are reduced to safe codes. INTERNET_OPERATIONS.md now documents both browser and Edge Function response limits.
- Provider-response Deno tests 6/6 passed.

### Rate-limit RPC least privilege
- Migration 20261127010000 now revokes all direct table privileges on intel_request_events from PUBLIC, anon, authenticated and service_role. The Edge Function uses only the RPC; service_role has EXECUTE but no direct ledger SELECT/INSERT.
- Expanded the disposable PostgreSQL test to run concurrent quota consumption under SET ROLE service_role.
- Tests verify the function is SECURITY DEFINER, owned by a superuser, has pg_catalog-only search_path, the ledger has RLS enabled, and direct service_role SELECT/INSERT are denied.
- Deno check and all tests passed; PostgreSQL 16 quota, six-way concurrency, per-user isolation, invalid arguments, RPC grants, direct-table denial and 24-hour retention passed.

### Final CI
- Application CI [46544381320](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46544381320): typecheck, production build and Docker Compose passed.
- Supabase regression [46544381308](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46544381308): Deno check; audited mutation 4/4; bounded provider response 6/6; provider errors 2/2; public lookup 6/6; request body 4/4; indicator/shared policy 8/8; CORS 4/4; PostgreSQL 16 integration passed.
- Latest PR #11 head: 796912db02fcdc100319e2118b697e38a8f809b2.

### Live Supabase and release boundary
- Project robmzfodqbijekqxrhyd remains ACTIVE_HEALTHY, PostgreSQL 17.12.0.000, Frankfurt.
- Hosted migration history still stops at 20261125023221; 20261127010000 is not applied.
- Hosted intel-enrichment remains version 6 with the older count-then-insert quota, wildcard CORS, unbounded JSON parsing and unchecked audit persistence. None of the branch fixes are live.
- No hosted migration, Edge Function deployment, secret or permission change was performed.
- PR #11 remains draft and unmerged. main remains on Vite 7.2.2 until PR #7 is reviewed/merged; issue #12 branch protection still requires owner approval.


## Final provider egress allow-list — 2026-12-01 (PR #11 head 5a59307)

- Server-side provider requests are restricted to exact HTTPS origins: api.shodan.io, api.platform.censys.io, api.abuseipdb.com and www.virustotal.com.
- requestProviderJson rejects malformed/non-HTTPS/unapproved URLs before network access and uses redirect=error to block provider-controlled redirect destinations.
- Provider response tests now 8/8, including origin allow-list and redirect checks.
- Final application CI [46544823438](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46544823438) and Supabase regression [46544823397](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46544823397) passed on head 5a5930721332ad028e22697d20bd7a6f0f5d2d19.
- One intermediate run caught a missing safe error-code mapping for blocked origins; the mapping was fixed and the final run passed.
- No production migration/deployment. Live Supabase remains on Edge Function version 6.
