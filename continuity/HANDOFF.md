# BLACKVEIL — Next Execution Handoff

Read this file and `continuity/STATUS.md`, then verify live GitHub and Supabase state before making changes. No open draft PR is part of `main`.

## Latest verified changes — 2026-11-30

PR #11 now has exact-origin CORS, durable pre-egress auditing, and one shared privacy policy for the browser and Edge Function.

- Canonical indicator policy: `supabase/functions/_shared/indicator.ts`.
- Frontend re-export: `src/lib/indicator.ts`; Edge Function re-export: `supabase/functions/intel-enrichment/indicator.ts`.
- The Threat Intelligence IOC register validates RDAP targets before fetch; private/local/reserved/unsupported indicators stay local; `.arpa` reverse-DNS and `.alt` names are blocked.
- The Edge Function rejects unlisted and opaque `null` browser origins; `BLACKVEIL_ALLOWED_ORIGINS` overrides the exact-origin defaults.
- `threat_intelligence.enrichment_requested` is persisted before provider egress; no provider call occurs if that audit insert fails.
- Latest PR #11 head: `c18f8819f8bf04d21501024e498e94a0e3d7d826`.
- Application CI [46323395222](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395222): passed.
- Supabase regression CI [46323395216](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395216): passed — Deno type-check, 7/7 indicator/shared-module tests (including `.arpa` and `.alt`), 4/4 CORS tests, PostgreSQL 16 quota/concurrency/grants/retention tests.
- Hosted Supabase remains on Edge Function version 6; migration and function changes are not deployed.

## Additional verified work — 2026-11-30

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

## PR #11 final security pass — 2026-11-30

A deeper review found that the Threat Intelligence IOC register had a separate direct RDAP request. It now uses the same public-indicator policy as Internet Intelligence and the Edge Function.

- Canonical policy: `supabase/functions/_shared/indicator.ts`.
- Frontend re-export: `src/lib/indicator.ts`.
- Edge Function re-export: `supabase/functions/intel-enrichment/indicator.ts`.
- Deno tests verify both paths resolve to the same module and that only public IPv4/domain indicators produce RDAP URLs.
- The authenticated Edge Function now uses exact-origin CORS allow-listing; wildcard CORS is removed.
- A `threat_intelligence.enrichment_requested` audit event is persisted before provider egress; if it fails, no external request is made.
- Latest validated code commit: `529e4e06771331330615f5397191926f29d0ee04`. The latest PR #11 head is `c18f8819f8bf04d21501024e498e94a0e3d7d826` (backend setup documentation); the tested implementation is included in that head.
- Application CI [46323395222](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395222): passed.
- Supabase regression CI [46323395216](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395216): passed — Deno check, 7/7 indicator/shared-module tests, 4/4 CORS tests, PostgreSQL 16 quota/concurrency/grants/retention tests.
- Hosted Supabase remains on Edge Function version 6; migration and function changes are not deployed.

## Immediate priorities

1. **Finish reproducible dependency installation (PR #7 / issue #3).**
   - Vite 7.3.8, fail-closed npm audit, loopback-only Vite dev/preview defaults and checkout/setup-node v7 are implemented on `chore/dependency-audit-report`.
   - CI [46200038889](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46200038889) passed; audit artifact reports zero vulnerabilities across 133 dependencies.
   - The full lockfile artifact from [45721774732](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/45721774732) (artifact ID `15073050403`) was downloaded and inspected (lockfile v3, root dependencies match PR #7, Vite 7.3.8). It expires **2026-12-02 23:30 UTC** and is not committed. Do not create a truncated or hand-written lockfile.
   - Commit exact lockfile bytes if a safe transfer path is available; then replace `npm install` with `npm ci`, update README installation instructions and rerun audit/typecheck/build/Compose.
   - `main` still uses Vite 7.2.2 and the old dev/preview host binding. Do not call main remediated.

2. **Finish and release-review provider privacy/rate-limit work (PR #11 / issue #9).**
   - Canonical privacy policy now lives in Supabase `_shared`; browser DNS/RDAP/CT, the IOC register's RDAP path and Edge Function provider requests use the same guard.
   - Exact-origin CORS and pre-egress audit persistence are implemented on PR #11.
   - Latest application CI [46323395222](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395222) and regression CI [46323395216](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395216) passed; 7/7 indicator tests, 4/4 CORS tests and disposable PostgreSQL 16 quota tests passed.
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

5. **Lazy-module runtime validation (PR #6 / issue #4).**
   - Test Academy, Operations, Auth, Profile, Mission Modules, Internet Intelligence and Audit Feed in a real browser, including loading/error recovery and narrow mobile layouts.
   - Do not close issue #4 based only on build and chunk-size CI.

6. **Cyber-range and continuity architecture (PR #2 and PR #1).**
   - Review Compose isolation, capability dropping, no-new-privileges, resource limits, pinned images and regression coverage.
   - Treat the continuity control plane as a foundation only. Review checkpoint/handoff behavior, retries, provider contracts, authentication, idempotency, auditability and failure recovery. No deployment is authorized.

## Execution discipline

- Inspect the current repository state before changing files; avoid duplicating work from open PRs.
- Work in feature/fix branches and update draft PRs when changes are coherent.
- Run typecheck, build, relevant tests, dependency audit and Compose validation as applicable.
- Update status and handoff after meaningful changes with exact commit hashes, CI links, test results and blockers.
- Never merge, deploy, publish, enable paid services, change permissions/secrets, or perform destructive actions without explicit owner approval.
- Never describe disposable CI tests as hosted Supabase verification.
