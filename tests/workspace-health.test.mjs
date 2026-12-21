import test from 'node:test'
import assert from 'node:assert/strict'
import { checkCloudSync } from '../src/lib/workspace-health.ts'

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

test('missing Supabase configuration reports local mode without a request', async () => {
  let requested = false
  const result = await checkCloudSync(undefined, 'public-key', async () => {
    requested = true
    return new Response(null, { status: 200 })
  })
  assert.equal(result, 'local')
  assert.equal(requested, false)
})
