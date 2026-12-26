import test from 'node:test'
import assert from 'node:assert/strict'
import { readJson, readJsonArray, readJsonRecord, readJsonStringArray, writeJson } from '../src/lib/local-storage.ts'

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null },
    setItem(key, value) { values.set(key, String(value)) },
  }
}

test('reads valid JSON and preserves the stored value', () => {
  const storage = memoryStorage({ records: '[{"id":"a"}]' })
  assert.deepEqual(readJsonArray('records', storage), [{ id: 'a' }])
})

test('returns safe defaults for missing, malformed, and wrong-shaped data', () => {
  const storage = memoryStorage({ malformed: '{', object: '[]', array: '{"id":"a"}' })
  assert.deepEqual(readJson('missing', { ready: false }, storage), { ready: false })
  assert.deepEqual(readJsonArray('malformed', storage), [])
  assert.deepEqual(readJsonArray('array', storage), [])
  assert.deepEqual(readJsonRecord('object', storage), {})
})

test('filters invalid values from persisted string arrays', () => {
  const storage = memoryStorage({ values: '["course-1",4,null,"course-2"]' })
  assert.deepEqual(readJsonStringArray('values', storage), ['course-1', 'course-2'])
})

test('returns false rather than throwing when storage is unavailable or quota is exceeded', () => {
  const unavailable = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
  const quota = { getItem() { return null }, setItem() { throw new DOMException('quota exceeded', 'QuotaExceededError') } }
  assert.deepEqual(readJsonArray('items', unavailable), [])
  assert.equal(writeJson('items', [], unavailable), false)
  assert.equal(writeJson('items', [], quota), false)
})

test('returns false for unserializable values and does not mutate storage', () => {
  const storage = memoryStorage()
  const circular = {}; circular.self = circular
  assert.equal(writeJson('circular', circular, storage), false)
  assert.equal(storage.getItem('circular'), null)
})

test('writes JSON and reports success', () => {
  const storage = memoryStorage()
  assert.equal(writeJson('items', [{ id: 'a' }], storage), true)
  assert.deepEqual(readJsonArray('items', storage), [{ id: 'a' }])
})
