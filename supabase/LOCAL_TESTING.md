# Local Supabase integration testing

BLACKVEIL includes a disposable local Supabase stack for exercising the complete `intel-enrichment` path without linking to or modifying the hosted project.

## Requirements

- Docker Engine with Compose support.
- Supabase CLI **3.5.0** (the same version pinned in GitHub Actions).
- `curl`, `jq` and Bash.
- Enough memory for PostgreSQL, GoTrue/Auth, PostgREST, Kong and the Edge Runtime. Optional services are excluded.

## Run locally

From the repository root:

```bash
supabase start --exclude realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor
supabase status -o env > /tmp/blackveil-supabase.env
SUPABASE_ENV_FILE=/tmp/blackveil-supabase.env bash scripts/test-supabase-stack.sh
supabase stop --no-backup
```

The test script starts the `intel-enrichment` Edge Function and uses the publishable/secret key maps and API URL injected by the local Edge Runtime. It does not read or require production secrets. The status file contains disposable local keys; keep it out of Git and never replace them with hosted project keys.

The local Auth configuration disables email confirmation only for this disposable stack so the test can obtain real short-lived JWTs for two isolated users. The function remains configured with `verify_jwt = true`; the tests do not use `--no-verify-jwt`.

## What is exercised

1. Supabase Auth creates two users and issues access tokens.
2. PostgREST enforces owner-scoped RLS for `threat_indicators`: owner insert/read succeeds, another user sees no row, forged ownership is rejected, and anonymous reads return no rows under RLS.
3. The `consume_intel_request` RPC is unavailable to an authenticated user and callable by `service_role` only.
4. The RPC accepts five calls, rejects the sixth and keeps separate users' quotas independent.
5. The rate-limit ledger rejects direct REST access, including direct access by `service_role`; the RPC is the only supported path.
6. The JWT-verified Edge Function rejects missing authentication, unlisted CORS origins, loopback indicators, malformed JSON and oversized bodies.
7. A valid public indicator completes with provider status `not_configured` because provider API keys are deliberately absent. Both start and completion audit events must be visible to the owning user.

The GitHub Actions workflow runs the same test against a fresh local stack on relevant pull requests and pushes to `main`. It uploads only startup/shutdown/function diagnostics; generated local JWT keys and the environment file are not uploaded.

## Explicit limitations

- No hosted Supabase project is linked, migrated, configured or deployed by this workflow.
- No production credentials or third-party provider keys are supplied.
- Successful provider API responses and provider-specific quotas are not tested here.
- OAuth provider callbacks, email delivery, hosted CORS configuration, production DNS/egress policy and deployed Edge Function version still require separately approved environment testing.
- A passing local stack test proves the checked-in migrations and function work together in the pinned local stack; it does not prove that the hosted project has received them.

Keep the hosted release separate: review the migration, approve the target project, apply migrations, deploy the matching function and verify the deployed version before considering the live service protected.
