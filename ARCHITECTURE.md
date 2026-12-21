# Architecture (repo map)

One-page map so a new contributor (human or AI) understands BLACKVEIL at first read.

## What it is
A local-first cybersecurity workspace (React SPA): operations register, toolbox, public Internet intelligence lookups, threat-intel IOC register, labs and an Academy. It currently runs in **LOCAL MODE** when no configured, reachable Supabase project is available. The Academy is a supporting module, not the whole product.

## Runtime pieces
| Piece | Where | Hosting |
|---|---|---|
| SPA (React 19 + TypeScript + Vite) | src/, index.html | GitHub Pages (deploy.yml) |
| Local cyber range (Juice Shop, WebGoat, Kali tools, ZAP baseline) | labs/ (Docker Compose, image digests pinned) | the user's own machine only |
| Optional cloud (Supabase auth/DB + intel-enrichment Edge Function) | supabase/migrations, supabase/functions | Source integration exists; hosted deployment is not established by repository contents |

## Folder map
- src/main.tsx → src/App.tsx: shell, navigation between modules, status label.
- src/lib/workspace-health.ts, use-workspace-health.ts: health check. No Supabase URL/key configured → local immediately, with no network request. A URL and key are set and /auth/v1/health answers → cloud.
- src/lib/cloud-gate.ts: withCloudClient() creates a Supabase client only when health is cloud, so no auth/session/network code runs in local mode.
- src/lib/supabase.ts: client factory (publishable key only, never service-role).
- src/Operations.tsx: engagement register (target, authorization confirmation, scope). Documents work, launches nothing. Stored in localStorage.
- src/PlatformCore.tsx, src/MissionModules.tsx: toolbox, assets/cases/vulns registers, IOC register and lab checkpoints (localStorage).
- src/InternetRecon.tsx: live public DNS, RDAP, Certificate Transparency and NVD lookups straight from the browser.
- src/Academy.tsx, src/academy-additional-courses.ts, academy.css: courses, quizzes and progress (localStorage).
- src/AuthPanel.tsx, src/Profile.tsx, src/AuditFeed.tsx: account and "Hat" profile UI, which only matters in cloud mode.
- scripts/: CI guards (dev server bound to 127.0.0.1, lab boundaries, image digest pins). tests/: health check tests.

## Data flow
UI action → React state → localStorage (keys like blackveil.labs.passed). Public lookups go browser → public APIs (DNS-over-HTTPS, RDAP, crt.sh, NVD). Optional cloud flows require a configured and reachable Supabase project; no BLACKVEIL-hosted application server is implied.

## Security boundaries
- Ethical scope only: no stealth, credential theft, persistence or actions against systems without authorization (see SECURITY.md).
- Status labels must be honest: CHECKING → CLOUD SYNC or LOCAL MODE, never "LIVE" without a real check.
- Labs run in isolated local containers. The dev server binds to 127.0.0.1 by default.
- No secrets in the frontend. A future/optional backend needs RLS (supabase/migrations) before going live.

## Run / test / deploy
```sh
npm install
npm run dev
npm run typecheck && npm run build
npm run test:health && npm run test:dev-host && npm run check:lab && npm run check:lab-image-pins
```

CI (ci.yml): npm audit --audit-level=high, typecheck, tests, build, Compose config check, lab policy checks. Deploy: deploy.yml → GitHub Pages.

## Gotchas
- localStorage is per browser and device: clearing site data wipes progress.
- Cloud integration is optional and is not considered live until a selected hosted project, applied migrations, provider settings and end-to-end auth/RLS behavior have been independently verified.
- Reactivating a backend requires a suitable project, then applying and validating migrations, then finishing the backend-dependent draft work (including PRs #11 and #14 where still applicable).

## Current backend availability (verified source state)

The presence of Supabase client code, SQL migrations or Edge Functions in this repository does **not** mean a hosted backend is currently available. Treat the runtime as **local-first** unless the selected project is independently verified.

| Capability | Repository implementation | Live-service status |
|---|---|---|
| Browser workspace records | Implemented with localStorage | Local and usable without a backend |
| Supabase client and cloud gate | Optional source integration | Requires valid project URL/key and a reachable Auth health endpoint |
| Auth providers and profiles | Client flows, migrations and RLS definitions exist in source | Not production-verified; provider configuration and applied migrations must be checked in the selected project |
| intel-enrichment Edge Function | Source and tests exist | Not available unless deployed with required server-side secrets |
| Team/cloud persistence for local assets, cases and reports | Not implemented | Not available |
| Endpoint agents and remote orchestration | Architecture requirements only | Not implemented |
| Payments/certificates | Planning and schema material only | Not enabled |

**Documentation rule:** describe cloud features as optional/source-present until an actual hosted project, migration state, provider configuration and end-to-end behavior have been verified. Do not claim that a dedicated Supabase project is active based solely on repository files. A local CI Supabase stack proves migration/function behavior in that disposable test environment only; it does not prove a hosted deployment.

When Supabase configuration is absent or health checks fail, the application must remain in LOCAL MODE and must not imply that records are synchronized. When configuration is present, verify auth, ownership/RLS and data flows against the intended project before describing them as operational.
