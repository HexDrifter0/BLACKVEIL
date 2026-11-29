# BLACKVEIL — Continuity Status

Last verified: 2026-11-30
Default branch: `main` — `c6452e6f3bee4af39ea4ab2d07338c5306abe63e`

## Current repository state

All active changes remain in feature branches and draft PRs. No PR has been merged to `main`. CI success is not a production deployment.

| Workstream | Branch / PR | Verified state | Remaining |
|---|---|---|---|
| Continuity control-plane foundation | `feat/autonomous-continuity-control-plane` / PR #1 | Draft foundation and durable status/handoff docs; CI previously passed: [46082461013](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46082461013) | Review runtime, tests, provider contracts, idempotency and failure recovery; no deployment |
| Local cyber-range boundary guard | `quality/lab-network-boundary-guard` / PR #2 | Resource, privilege and restart guard CI passed: [46322767643](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46322767643) | Local Docker runtime smoke test unavailable; review remaining sandbox hardening |
| Lazy workspace modules and bundle budget | `perf/lazy-load-workspace-modules-main` / PR #6 | CI passed: [45721865606](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/45721865606); initial entry 411.31 kB minified / 120.99 kB gzip; 7/7 lazy chunks | Browser navigation, loading/error recovery and mobile smoke tests |
| Vite security remediation, audit gate and local bind | `chore/dependency-audit-report` / PR #7 | Vite 7.3.8; fail-closed npm audit gate; loopback-only dev/preview; checkout/setup-node v7. CI [46200038889](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46200038889) passed; artifact reports 0 vulnerabilities across 133 dependencies | Commit exact lockfile artifact `15073050403` (expires 2026-12-02 23:30 UTC) and switch to `npm ci`; update README install instructions |
| Truthful workspace status labels | `fix/accurate-workspace-status` / PR #8 | CI passed: [45721530951](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/45721530951) | Browser/UI review |
| Atomic provider rate limiting and indicator privacy | `fix/atomic-intel-rate-limit` / PR #11 | Exact-origin CORS, pre-egress audit, shared `_shared` indicator policy and IOC RDAP guard; application CI [46323395222](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395222) and regression CI [46323395216](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395216) passed; 7/7 indicator tests and 4/4 CORS tests, including `.arpa` reverse-DNS and `.alt` special-use domain rejection | Review SQL/function and release plan; hosted function remains v6; no deployment |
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

- [#3 — Vite security remediation](https://github.com/HexDrifter0/BLACKVEIL/issues/3): PR #7 reports zero vulnerabilities across 133 resolved dependencies. The full `package-lock.json` artifact from [45721774732](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/45721774732) was downloaded and inspected (lockfile v3, Vite 7.3.8) but is not committed. `main` still declares Vite 7.2.2 and has the old dev/preview binding. Keep open until lockfile + `npm ci` are verified.
- [#4 — Bundle size and lazy modules](https://github.com/HexDrifter0/BLACKVEIL/issues/4): budget and 7/7 chunk split are verified; browser/mobile smoke tests remain.
- [#9 — Concurrency-safe provider rate limit](https://github.com/HexDrifter0/BLACKVEIL/issues/9): PR #11 includes atomic quota, audit failure handling and private-indicator blocking across browser and Edge Function paths. Hosted version 6 remains on the old implementation.
- [#12 — Protect main and require verified CI](https://github.com/HexDrifter0/BLACKVEIL/issues/12): GitHub reports `main` unprotected, with protection disabled and no required status checks. No settings were changed.
- [#13 — Supabase RLS/index advisor findings](https://github.com/HexDrifter0/BLACKVEIL/issues/13): addressed in draft PR #14; disposable PostgreSQL regression passed.

## Latest execution — 2026-11-30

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
- Supabase regression CI [46323395216](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46323395216): passed — Deno check, 7/7 indicator/shared-module tests (including `.arpa` and `.alt`), 4/4 CORS tests, PostgreSQL 16 quota/concurrency/grants/retention tests.
- Hosted Supabase remains on Edge Function version 6; migration and function changes are not deployed.

## Environment and safety

- `main` is unprotected according to GitHub branch metadata. Branch protection/rulesets require owner approval and have not been changed.
- No PR has been merged; no hosted Supabase migration, Edge Function deployment, service activation or paid resource creation has occurred.
- No production database, secrets, credentials, billing, repository permissions or protected-branch settings have been changed.
- Builds verify compilation, not live authentication, provider connectivity, agent pairing or browser-level behavior.
- Keep the strict zero-cost constraint. Never merge, deploy, publish, modify permissions/secrets, or perform destructive actions without explicit owner approval.
