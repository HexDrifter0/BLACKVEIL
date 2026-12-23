# Architecture (repo map)

One-page map so a new contributor (human or AI) understands BLACKVEIL at first read.

## What it is
A local-first cybersecurity workspace (React SPA): operations register, toolbox, public Internet intelligence lookups, threat-intel IOC register, labs and an Academy. It currently runs in **LOCAL MODE**: no dedicated BLACKVEIL Supabase project is currently connected to the available account (checked 2026-12-24). The repository contains optional Supabase integration code, but cloud auth and persistence must be treated as unavailable until a project is selected, configured, migrated and verified. Browser workspace records remain local.

## Runtime pieces
| Piece | Where | Hosting |
|---|---|---|
| SPA (React 19 + TypeScript + Vite) | `src/`, `index.html` | GitHub Pages (`.github/workflows/deploy.yml`) |
| Local cyber range (Juice Shop, WebGoat, Kali tools, ZAP baseline) | `labs/` (Docker Compose, image digests pinned) | the user's own machine only |
| Optional cloud (Supabase auth/DB + `intel-enrichment` Edge Function) | `supabase/migrations`, `supabase/functions` | **not deployed**; draft PRs #11 and #14 depend on a backend |

## Folder map
- `src/main.tsx` → `src/App.tsx`: shell, navigation between modules, status label.
- `src/lib/workspace-health.ts`, `use-workspace-health.ts`: health check. No Supabase URL/key configured → `local` immediately, with no network request. A URL and key are set and `/auth/v1/health` answers → `cloud`.
- `src/lib/cloud-gate.ts`: `withCloudClient()` creates a Supabase client only when health is `cloud`, so no auth/session/network code runs in local mode.
- `src/lib/supabase.ts`: client factory (publishable key only, never service-role).
- `src/Operations.tsx`: engagement register (target, authorization confirmation, scope). Documents work, launches nothing. Stored in `localStorage`.
- `src/PlatformCore.tsx`, `src/MissionModules.tsx`: toolbox, assets/cases/vulns registers, IOC register and lab checkpoints (`localStorage`).
- `src/InternetRecon.tsx`: live public DNS, RDAP, Certificate Transparency and NVD lookups straight from the browser.
- `src/Academy.tsx`, `src/academy-additional-courses.ts`, `academy.css`: courses, quizzes and progress (`localStorage`).
- `src/AuthPanel.tsx`, `src/Profile.tsx`, `src/AuditFeed.tsx`: account and "Hat" profile UI, which only matters in cloud mode.
- `scripts/`: CI guards (dev server bound to 127.0.0.1, lab boundaries, image digest pins). `tests/`: health check tests.

## Data flow
UI action → React state → `localStorage` (keys like `blackveil.labs.passed`). Public lookups go browser → public APIs (DNS-over-HTTPS, RDAP, crt.sh, NVD). Nothing goes to a BLACKVEIL server today.

## Security boundaries
- Ethical scope only: no stealth, credential theft, persistence or actions against systems without authorization (see `SECURITY.md`).
- Status labels must be honest: CHECKING → CLOUD SYNC or LOCAL MODE, never "LIVE" without a real check.
- Labs run in isolated local containers. The dev server binds to 127.0.0.1 by default.
- No secrets in the frontend. A future backend needs RLS (`supabase/migrations`) before going live.

## Run / test / deploy
```sh
npm install
npm run dev
npm run typecheck && npm run build
npm run test:health && npm run test:dev-host && npm run check:lab && npm run check:lab-image-pins
```
CI (`ci.yml`): `npm audit --audit-level=high`, typecheck, tests, build, compose config check, lab policy checks. Deploy: `deploy.yml` → GitHub Pages.

## Gotchas
- `localStorage` is per browser and device: clearing site data wipes progress.
- Reactivating a backend means a new free project (Supabase slots are taken by Hexguard and Siege), then applying the migrations, then finishing draft PRs #11 and #14.
