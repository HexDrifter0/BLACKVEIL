export type WorkspaceHealth = 'checking' | 'cloud' | 'local'
export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

export async function checkCloudSync(
  url?: string,
  key?: string,
  fetcher: FetchLike = fetch,
  timeoutMs = 3000,
): Promise<Exclude<WorkspaceHealth, 'checking'>> {
  if (!url?.trim() || !key?.trim()) return 'local'

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const healthUrl = new URL('/auth/v1/health', url).toString()
    const response = await fetcher(healthUrl, {
      method: 'GET',
      headers: { apikey: key, Accept: 'application/json' },
      signal: controller.signal,
    })
    return response.ok ? 'cloud' : 'local'
  } catch {
    return 'local'
  } finally {
    clearTimeout(timeout)
  }
}
