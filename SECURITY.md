# BLACKVEIL security model

## Trust boundaries
1. Browser tools process user-supplied data locally unless a module explicitly states otherwise.
2. A browser client may contain only a Supabase publishable key (or legacy anon key). Never put a service-role or secret key in `.env.local` variables prefixed with `VITE_`.
3. Remote endpoint management is disabled until an endpoint agent is installed by the device owner, paired with a short-lived challenge, and explicitly authorized.
4. High-impact actions require a scoped approval, an audit record, and a revocation path.
5. Lab workloads must run in isolated, disposable environments with no implicit route to production networks.

## Authorization policy
- Only assess assets for which the operator has documented authorization.
- Every engagement must define target identifiers, allowed techniques, time window, and stop conditions.
- No stealth access, credential harvesting, persistence, evasion, or uncontrolled lateral movement.
- The five interface profiles are workflow presets. They do not grant additional permissions.

## Secrets and deployment
- Keep `.env.local` out of Git.
- Rotate any credential accidentally committed to source control.
- Enable RLS on every exposed Supabase table and write ownership-aware policies.
- Keep service-role credentials exclusively in trusted server-side environments.
- Review dependency updates and CI output before deployment.

## Current implementation status

Status below describes the repository's default branch unless explicitly marked otherwise. A passing build or an open pull request is not evidence that a control is deployed.

### Available in the browser workspace
- Local-first utilities include network calculations, hashing, IOC extraction, log triage, Base64, JWT inspection, password-strength estimation, URL parsing and regular-expression testing.
- Account, profile, engagement, threat-intelligence and audit interfaces exist, but their cloud capabilities depend on the selected Supabase project, applied migrations, configured providers and deployed Edge Functions.
- Asset inventory, case management, vulnerability findings and Markdown reports are local-browser records. They are not immutable evidence or shared team records.

### Remote and active capabilities
- Device agents and remote orchestration are not operational until separately installed agents, pairing, backend authorization and revocation are deployed and tested.
- Browser-only pages must not claim to perform network scans, packet capture, endpoint inspection or arbitrary shell execution.
- The HTTP headers audit remains intentionally unavailable in the browser. Re-enabling it requires the scoped SSRF-safe backend described in issue #15.
- Credentialed threat providers require server-side secrets and an authenticated, quota-limited backend. A configured-looking UI is not proof that provider calls are live.

### Cyber range
- The repository contains an optional Docker Compose range for intentionally vulnerable training targets.
- Isolation guards and resource limits are maintained in a pull request until merged. CI validation of normalized Compose configuration does not replace a runtime smoke test on a disposable host.
- The range is for local, disposable labs only and must not be exposed publicly.

### Branch and deployment distinction
- Security fixes in open pull requests do not protect the default branch or hosted services until reviewed, merged and separately deployed where applicable.
- Before release, verify the exact default-branch commit, dependency lockfile, required CI checks, Supabase migration history and deployed Edge Function versions.
- The atomic intelligence rate-limit migration, exact-origin CORS, bounded provider handling and related Edge Function changes are documented in PR #11. They remain branch-only until that PR is merged and the hosted migration/function are deliberately released.
- Vite dependency remediation and reproducible installation are documented in PR #7. The default branch remains exposed to any findings still present in its own dependency manifest until that remediation is integrated.

Security reviews must report each capability as one of: implemented and tested on the default branch, implemented only on a named branch, configured but not verified, or not implemented. Never collapse these states into a generic “secure” or “operational” label.
