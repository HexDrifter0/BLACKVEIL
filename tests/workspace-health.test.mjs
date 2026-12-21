import test from 'node:test'
import assert from 'node:assert/strict'
import { checkCloudSync } from '../src/lib/workspace-health.ts'
import { withCloudClient } from '../src/lib/cloud-gate.ts'

test('configured and reachable Supabase reports cloud sync', async () => {
  let request
  const result = await checkCloudSync('https://example.supabase.co', 'public-key', async (url, init) => {
    request = { url, init }
    return new Response(null, { status: 200 })
  })
  assert.equal(result, 'cloud')
  assert.equal(request.url, 'https://example.supabase.co/auth/v1/health')
  assert.equal(request.init.method, 'GET')
  assert.equal(request.init.headers.apikey, 'public-key')
})

test('configured but unreachable Supabase reports local mode', async () => {
  const result = await checkCloudSync('https://example.supabase.co', 'public-key', async () => {
    throw new Error('network unavailable')
  })
  assert.equal(result, 'local')
})

test('configured Supabase that times out reports local mode', async () => {
  const result = await checkCloudSync('https://example.supabase.co', 'public-key', (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    }), 5)
  assert.equal(result, 'local')
})

test('missing Supabase URL or key reports local mode without a request', async () => {
  for (const [url, key] of [[undefined, 'public-key'], ['https://example.supabase.co', undefined], ['', 'public-key'], ['https://example.supabase.co', '']]) {
    let requested = false
    const result = await checkCloudSync(url, key, async () => {
      requested = true
      return new Response(null, { status: 200 })
    })
    assert.equal(result, 'local')
    assert.equal(requested, false)
  }
})


test('local and checking workspace states never initialize or call Supabase', () => {
  for (const health of ['local', 'checking']) {
    let calls = 0
    const client = withCloudClient(health, () => { calls += 1; return { auth: { getSession: () => { calls += 1 } } } })
    assert.equal(client, null)
    assert.equal(calls, 0)
  }
})

test('cloud workspace permits lazy Supabase client initialization and calls', () => {
  let calls = 0
  const client = withCloudClient('cloud', () => ({ auth: { getSession: () => { calls += 1 } } }))
  assert.ok(client)
  assert.equal(calls, 0)
  client.auth.getSession()
  assert.equal(calls, 1)
})
