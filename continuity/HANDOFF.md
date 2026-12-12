# BLACKVEIL — Next Execution Handoff

Read this file and `continuity/STATUS.md`, then verify live GitHub and Supabase state before making changes. No open draft PR is part of `main`.

## Latest execution — 2026-12-02

The complete local Supabase stack test for PR #11 now passes: [workflow 46773725911](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46773725911). App CI [46773725909](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46773725909) and the Deno/PostgreSQL regression [46773725931](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46773725931) also pass on the same head.

The local suite creates two real Auth users/JWTs, tests PostgREST RLS and owner isolation, calls the service_role-only quota RPC (5 accepted, sixth rejected), verifies direct ledger REST denial including service_role, and invokes the JWT-verified Edge Function through local Supabase. It checks CORS, private indicators, malformed/oversized bodies, and request/completion audit events. Provider keys are absent, so no provider egress is configured. The local stack is stopped and diagnostics are redacted.

The first attempt found a test expectation bug: anonymous PostgREST reads are HTTP 200 with an empty array under RLS, not necessarily 401/403. The test now asserts the empty result and passes.

**Next work:** review the new PR #11 diff, then keep the hosted release gated on explicit owner approval. Hosted Supabase remains on Edge Function v6; do not apply the migration or deploy. Continue the separate Vite/lockfile, RLS performance, branch-protection, UI/browser and cyber-range workstreams without merging or changing production settings.


## Latest verified changes — 2026-12-01

PR #11 now has exact-origin CORS, durable pre-egress auditing, and one shared privacy policy for the browser and Edge Function.

- Canonical indicator policy: `supabase/functions/_shared/indicator.ts`.
- Frontend re-export: `src/lib/indicator.ts`; Edge Function re-export: `supabase/functions/intel-enrichment/indicator.ts`.
- The Threat Intelligence IOC register and main toolbox validate RDAP/DNS targets before fetch; private/local/reserved/unsupported indicators stay local; `.arpa` reverse-DNS and `.alt` names are blocked.
- Provider fetch/runtime errors are reduced to safe codes; raw errors cannot expose a Shodan key embedded in a URL.
- Edge Function JSON request bodies are capped at 4,096 bytes during streaming; malformed/non-object payloads return 400 and oversized bodies 413.
- Internet Intelligence and the toolbox disclose public lookup destinations and warn against querying confidential subdomains.
- The browser-only HTTP headers audit is disabled and tracked for a scoped SSRF-safe backend in issue #15.
- The Edge Function rejects unlisted and opaque `null` browser origins; `BLACKVEIL_ALLOWED_ORIGINS` overrides the exact-origin defaults.
- `threat_intelligence.enrichment_requested` is persisted before provider egress; no provider call occurs if that audit insert fails.
- Latest PR #11 head: `055843d608fc693416b84d5ca78396b44b377b46`.
- Application CI [46541627464](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627464): passed.
- Supabase regression CI [46541627393](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627393): passed — Deno type-check, request bodies 4/4, provider errors 2/2, public DNS 2/2, indicator/shared-module 8/8, CORS 4/4, PostgreSQL 16 quota/concurrency/grants/retention tests.
- Hosted Supabase remains on Edge Function version 6; migration and function changes are not deployed.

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
- Supabase regression CI [46323395216](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395216): passed — Deno check, 7/7 indicator/shared-module tests, 4/4 CORS tests, PostgreSQL 16 quota/concurrency/grants/retention tests.
- Hosted Supabase remains on Edge Function version 6; migration and function changes are not deployed.

## Immediate priorities

1. **Review and prepare Vite remediation for approval (PR #7 / issue #3).**
   - Vite 7.3.8, fail-closed npm audit, loopback-only dev/preview, exact lockfile v3 and `npm ci` in CI/Pages/README are implemented on `chore/dependency-audit-report`.
   - Clean `npm ci`, audit (0 vulnerabilities across 84 audited packages), typecheck, build and Compose passed [46539670559](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46539670559); latest PR CI [46539848774](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46539848774) passed.
   - Review the diff and dependency audit before merging. `main` still uses Vite 7.2.2 and the old dev/preview host binding; do not call main remediated.

2. **Review provider privacy/rate-limit work and release boundary (PR #11 / issue #9).**
   - Canonical privacy policy lives in Supabase `_shared`; Internet Intelligence DNS/RDAP/CT, IOC RDAP and toolbox DNS/RDAP use shared validation. Provider errors are redacted; public egress destinations are disclosed; the browser HTTP headers audit remains disabled.
   - Exact-origin CORS and pre-egress audit persistence are implemented on PR #11.
   - Latest application CI [46541627464](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627464) and regression CI [46541627393](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627393) passed; request-body tests 4/4, provider-error tests 2/2, public DNS 2/2, indicators 8/8, CORS 4/4 and disposable PostgreSQL 16 quota tests passed.
   - The live Supabase project is active but `intel-enrichment` is still deployed at version 6. The hosted migration list does not include the atomic migration; live code still has the old count-then-insert check and ignores audit insert errors.
   - Do not apply migration or deploy function without explicit owner approval. After approval, release in order: apply migration, deploy matching Edge Function, verify version/migration history, then test authenticated quota/privacy/audit behavior.

3. **Review RLS/index tuning (PR #14 / issue #13).**
   - The live performance advisor found an unindexed `certificate_orders.user_id` FK, two auth RLS init-plan warnings, and three duplicate permissive profile policies. Four unused indexes were also reported; do not drop them without workload evidence.
   - PR #14 migration removes the broad profile ALL policy, retains SELECT/INSERT/UPDATE owner policies, wraps `auth.uid()` in scalar subqueries and adds the FK index.
   - Disposable PostgreSQL 16 regression [46200539132](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46200539132) and app CI [46200538995](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46200538995) passed.
   - Do not apply this migration to hosted Supabase without owner approval; re-run advisors after any approved release.

4. **Repository governance (issue #12).**
   - GitHub reports `main` unprotected with no required status checks. Recommend PR-only changes, required CI, review, conversation resolution and force-push/deletion restrictions.
   - Do not change branch protection or rulesets without explicit owner approval.

5. **Build the scoped HTTP headers audit backend (issue #15).**
   - The browser-only arbitrary URL fetch is disabled because it cannot reliably prevent DNS rebinding or private-network redirects.
   - Design an authenticated worker with asset ownership, explicit engagement scope/expiry, DNS resolution and IP pinning, per-hop redirect checks, strict egress/port/method allowlists, time/size/concurrency caps and pre/post audit events.
   - Add regression coverage for IPv4/IPv6 special-use ranges, DNS rebinding, redirect-to-private/metadata, URL userinfo, authorization, timeout and oversized responses. Keep the UI feature disabled until reviewed.

6. **Lazy-module runtime validation (PR #6 / issue #4).**
   - Test Academy, Operations, Auth, Profile, Mission Modules, Internet Intelligence and Audit Feed in a real browser, including loading/error recovery and narrow mobile layouts.
   - Do not close issue #4 based only on build and chunk-size CI.

7. **Cyber-range and continuity architecture (PR #2 and PR #1).**
   - Review Compose isolation, capability dropping, no-new-privileges, resource limits, pinned images and regression coverage.
   - Treat the continuity control plane as a foundation only. Review checkpoint/handoff behavior, retries, provider contracts, authentication, idempotency, auditability and failure recovery. No deployment is authorized.

## Execution discipline

- Inspect the current repository state before changing files; avoid duplicating work from open PRs.
- Work in feature/fix branches and update draft PRs when changes are coherent.
- Run typecheck, build, relevant tests, dependency audit and Compose validation as applicable.
- Update status and handoff after meaningful changes with exact commit hashes, CI links, test results and blockers.
- Never merge, deploy, publish, enable paid services, change permissions/secrets, or perform destructive actions without explicit owner approval.
- Never describe disposable CI tests as hosted Supabase verification.


## Latest execution checkpoint — 2026-12-01

- PR #7: exact lockfile v3 committed; CI and GitHub Pages workflows use `npm ci`; README clean install uses `npm ci`; clean install/audit/typecheck/build/Compose passed. Latest PR CI passed. `main` remains on Vite 7.2.2 pending review/merge.
- PR #11: safe provider error codes prevent credential-bearing fetch URLs from being returned; toolbox DNS/RDAP use shared validation; Internet Intelligence and toolbox now disclose provider egress; browser HTTP headers audit disabled and tracked in issue #15.
- PR #11 latest head: `055843d608fc693416b84d5ca78396b44b377b46`; application CI [46541627464](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627464) and Supabase regression [46541627393](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46541627393) passed.
- New issue #15 tracks the SSRF-safe backend design; no browser arbitrary-target request is enabled.
- Live Supabase `intel-enrichment` remains version 6; PR #11 migration/function are not deployed.
- GitHub branch metadata confirms `main` is unprotected (`protected: false`, `protection.enabled: false`, required status-check enforcement off); the dedicated protection endpoint returned 403 to this integration. No rules were changed.
- No merges, deployments, paid services, secrets, permission changes or destructive actions.


## Latest verified checkpoint — 2026-12-01 (BLACKVEIL PR #11)

Current PR #11 head: e365120ce80c614054504f5a6a16faa0447bb1a2.

### Implemented and CI-verified
- Cloud IOC mutations (ingest, delete one, delete all, RDAP enrichment update) now use runAuditedMutation: request event first, mutation second, failure/completion event attempt after. Initial audit failure blocks the mutation; completion-audit failure is surfaced explicitly.
- Signed-out/account-switch state no longer retains cloud IOC rows in the UI. Cloud delete requires a current authenticated session.
- Public browser lookups now use fetchPublicJson: 10s timeout, 512 KiB streaming cap by default, 1 MiB for Certificate Transparency, early Content-Length rejection, streaming cancellation and safe error codes.
- Toolbox, Internet Intelligence and IOC RDAP use the shared bounded helper. Limits and external disclosure are documented in INTERNET_OPERATIONS.md.
- Application CI [46543572234](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46543572234) passed.
- Supabase regression [46543572108](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46543572108) passed: audit helper 4/4, public lookup helper 6/6, provider errors 2/2, request bodies 4/4, indicators 8/8, CORS 4/4, PostgreSQL 16 quota/concurrency/isolation/grants/retention.
- UI audit records are not tamper-proof. Preserve server-side audit for high-impact operations.

### Live release boundary
- Supabase project robmzfodqbijekqxrhyd is active/healthy, but hosted intel-enrichment is still version 6.
- Hosted migration history does not include 20261127010000_atomic_intel_rate_limit; the new migration and Edge Function are not deployed.
- Live version 6 still has wildcard CORS, count-then-insert quota, unbounded JSON parsing and unchecked audit insertion. Do not describe PR #11 as live protection.
- Do not apply migrations or deploy without explicit owner approval.

### Other release gates
1. PR #7: exact lockfile v3 and npm ci are implemented and tested; keep issue #3 open until PR #7 is reviewed/merged. main remains on Vite 7.2.2.
2. PR #14: RLS/index migration tested on disposable PostgreSQL; hosted performance warnings remain until owner-approved application and advisor recheck.
3. Issue #12: main is unprotected; branch rules require owner approval.
4. Issue #15: keep HTTP headers audit disabled until a server-side worker enforces asset ownership, engagement scope/expiry, DNS/IP pinning, per-hop redirect checks, egress/port allowlists, time/size/concurrency caps and pre/post audit.
5. PR #6: still needs real browser/mobile navigation and loading/error recovery smoke tests.

No merges, deployments, hosted migrations, paid services, billing changes, secrets/permission changes or destructive actions were performed in this execution.


## Latest verified checkpoint — 2026-12-01 (BLACKVEIL PR #11 head 796912d)

### New implementation
- Server-side provider-response reader for Shodan, Censys, AbuseIPDB and VirusTotal: 9-second timeout, 512 KiB default body cap, early Content-Length and streaming enforcement, cancel oversized/non-success responses, reject invalid JSON and return safe error codes.
- Atomic rate-limit migration now revokes direct ledger access from PUBLIC, anon, authenticated and service_role. The service role can execute the SECURITY DEFINER RPC but cannot directly query or insert into intel_request_events.
- PostgreSQL tests run the concurrent quota calls under service_role and verify SECURITY DEFINER, superuser owner, pg_catalog-only search_path, RLS and direct-table denials.
- Browser public lookups remain bounded at 10 seconds/512 KiB (1 MiB for CT). Cloud IOC ingest/delete/delete-all/RDAP enrichment updates use request-before-mutation audit records; stale cloud IOC state is cleared on sign-out/account switch.

### Final validation
- Latest head: 796912db02fcdc100319e2118b697e38a8f809b2.
- Application CI [46544381320](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46544381320) passed.
- Supabase regression [46544381308](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46544381308) passed: Deno type-check; audited mutation 4/4; provider responses 6/6; provider errors 2/2; public lookups 6/6; request bodies 4/4; indicators 8/8; CORS 4/4; PostgreSQL 16 quota/concurrency/isolation/grants/retention/definer/RLS tests.
- Earlier type-check failures from missing generic provider-response types were fixed by adding explicit provider response types; the final head's Deno check passed.

### Release blockers
- Supabase project robmzfodqbijekqxrhyd is ACTIVE_HEALTHY, but hosted intel-enrichment remains version 6 and the atomic migration is absent. Do not claim the branch protections are live.
- PR #11 remains draft/unmerged; no hosted migration or function deployment.
- PR #7 has exact lockfile v3 and npm ci verified, but main remains on Vite 7.2.2 until review/merge.
- PR #14 RLS/index migration remains unapplied; live performance warnings remain.
- main remains unprotected; issue #12 requires owner action.
- HTTP headers audit remains disabled pending the scoped SSRF-safe backend in issue #15.
- No merges, deployments, paid services, billing changes, secrets/permission changes or destructive actions.


## Final provider-egress checkpoint — 2026-12-01 (head 5a59307)

- Edge Function provider egress is now limited to four exact HTTPS origins (Shodan, Censys, AbuseIPDB, VirusTotal); malformed/unapproved URLs are rejected before fetch and redirects are disabled.
- Provider response handling: 9s timeout, 512 KiB body cap, streamed enforcement, early Content-Length check, non-success/oversized body cancellation, fixed safe error codes.
- Provider-response tests 8/8; all other Deno suites and PostgreSQL 16 quota/security tests passed.
- Final application CI [46544823438](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46544823438) and Supabase regression [46544823397](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46544823397) passed on 5a5930721332ad028e22697d20bd7a6f0f5d2d19.
- Intermediate test exposed a missing safe-code mapping for blocked origins; fixed and rerun successfully.
- Hosted Supabase remains on Edge Function version 6; the atomic migration and new Edge Function are not deployed. No production changes.
