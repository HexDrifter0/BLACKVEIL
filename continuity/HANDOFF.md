# BLACKVEIL — Next Execution Handoff

Read `continuity/STATUS.md` first, then verify every branch, PR, issue and CI run against live GitHub state. This checkpoint is not proof that any open PR has merged.

## Immediate priorities

1. **Finish reproducible dependency installation (PR #7 / issue #3).**
   - Vite 7.3.8, the fail-closed npm audit gate and loopback-only Vite dev/preview defaults are implemented on `chore/dependency-audit-report`.
   - Latest CI [46200038889](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46200038889) passed checkout v7, setup-node v7, npm install, audit gate, typecheck, build and Compose validation. Its downloaded audit artifact reports zero vulnerabilities across 133 resolved dependencies.
   - The full lockfile artifact from run [45721774732](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/45721774732) is still available and was downloaded/inspected: lockfile v3, root dependencies match PR #7, Vite 7.3.8. It is not yet committed. Do not create a truncated or hand-written lockfile.
   - Commit the exact lockfile bytes if the available transfer path supports it; then replace `npm install` with `npm ci`, update README installation instructions and run audit, typecheck, build and Compose validation.
   - `main` still uses Vite 7.2.2 and `0.0.0.0` for dev/preview. The PR #11 main-based install log still reported one high-severity dependency finding. Do not describe main as remediated.
   - Keep issue #3 open until the lockfile is committed and clean `npm ci` passes.

2. **Node 24 action update is consolidated.**
   - The checkout/setup-node v7 changes from PR #10 are now included and verified in PR #7. PR #10 was closed as superseded, not merged; its branch remains available. Do not merge a duplicate action-only change.

3. **Preserve provider-indicator privacy (PR #11 / issue #9).**
   - The Edge Function now rejects private, loopback, link-local, CGNAT, reserved IPv4 and local-only/special-use domain suffixes before external provider requests.
   - Deno privacy suite passed 5/5 in [46199965985](https://github.com/HexDrifter0/BLACKVEIL/actions/runs/46199965985), alongside the PostgreSQL 16 quota regression suite.
   - Continue reviewing classification edge cases and make sure no other provider path sends internal indicators externally. Do not deploy the migration or Edge Function.

4. **Review atomic rate limiting (PR #11 / issue #9).**
   - Re-check SECURITY DEFINER ownership, fixed search_path, grants, RLS interaction, advisory lock ordering, audit failure behavior and rate-limit ledger indexes.
   - The CI suite passed in disposable PostgreSQL 16 only; this is not a hosted Supabase integration test.
   - Do not apply a hosted migration or deploy without explicit owner approval.

5. **Lazy-module runtime validation (PR #6 / issue #4).**
   - Test Academy, Operations, Auth, Profile, Mission Modules, Internet Intelligence and Audit Feed in a real browser, including loading/error recovery and narrow mobile layouts.
   - Do not close issue #4 based only on build and chunk-size CI.

6. **Repository governance (issue #12).**
   - GitHub reports `main` as unprotected with no required status checks. Recommend a PR requirement, CI gates, review, conversation resolution and force-push/deletion restrictions. Do not change branch protection or rulesets without explicit owner approval.

7. **Cyber-range and continuity architecture (PR #2 and PR #1).**
   - Review Compose isolation, capability dropping, no-new-privileges, resource limits, pinned images and regression coverage.
   - Treat the continuity control plane as a foundation only. Review checkpoint/handoff behavior, retries, provider contracts, authentication, idempotency, auditability and failure recovery. No deployment is authorized.

## Execution discipline

- Inspect the current repository state before changing files; avoid duplicating work from open PRs.
- Work in feature/fix branches and update draft PRs when changes are coherent.
- Run typecheck, build, relevant tests, dependency audit and Compose validation as applicable.
- Update `continuity/STATUS.md` and this handoff after meaningful changes, with commit hashes, CI run links, exact test results and remaining blockers.
- Never merge, deploy, publish, enable paid services, change permissions/secrets, or perform destructive actions without explicit owner approval.
- Never describe CI-only tests as live production verification.
