

## Current backend availability (verified source state)

The presence of Supabase client code, SQL migrations or Edge Functions in this repository does **not** mean a hosted backend is currently available. Treat the runtime as **local-first** unless the selected project is independently verified.

| Capability | Repository implementation | Live-service status |
|---|---|---|
| Browser workspace records | Implemented with `localStorage` | Local and usable without a backend |
| Supabase client and cloud gate | Optional source integration | Requires valid project URL/key and a reachable Auth health endpoint |
| Auth providers and profiles | Client flows, migrations and RLS definitions exist in source | Not production-verified; provider configuration and applied migrations must be checked in the selected project |
| `intel-enrichment` Edge Function | Source and tests exist | Not available unless deployed with required server-side secrets |
| Team/cloud persistence for local assets, cases and reports | Not implemented | Not available |
| Endpoint agents and remote orchestration | Architecture requirements only | Not implemented |
| Payments/certificates | Planning and schema material only | Not enabled |

**Documentation rule:** describe cloud features as optional/source-present until an actual hosted project, migration state, provider configuration and end-to-end behavior have been verified. Do not claim that a dedicated Supabase project is active based solely on repository files. A local CI Supabase stack proves migration/function behavior in that disposable test environment only; it does not prove a hosted deployment.

When Supabase configuration is absent or health checks fail, the application must remain in LOCAL MODE and must not imply that records are synchronized. When configuration is present, verify auth, ownership/RLS and data flows against the intended project before describing them as operational.
