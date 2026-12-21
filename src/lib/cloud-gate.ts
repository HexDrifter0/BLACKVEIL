import type { WorkspaceHealth } from './workspace-health'

// Client construction is the boundary: no Supabase client (and therefore no
// supabase-js auth/session/network behavior) exists until health is confirmed.
export function withCloudClient<T>(health: WorkspaceHealth, create: () => T): T | null {
  return health === 'cloud' ? create() : null
}
