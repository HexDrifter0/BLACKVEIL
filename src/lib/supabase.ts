import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { withCloudClient } from './cloud-gate'

let client: SupabaseClient | null = null

// A Supabase client is created only after the workspace health check succeeds.
// In local/checking mode this returns before supabase-js can initialize auth,
// restore a session, refresh a token or issue any request.
export function getSupabaseClient(cloudEnabled: boolean): SupabaseClient | null {
  return withCloudClient(cloudEnabled ? 'cloud' : 'local', () => {
    const url = import.meta.env.VITE_SUPABASE_URL?.trim()
    const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim()
    if (!url || !key) return null
    if (!client) client = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
    return client
  })
}
