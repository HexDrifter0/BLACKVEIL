import test from 'node:test'
import assert from 'node:assert/strict'
import { isPersistedIOC, readPersistedIOCs, writePersistedIOCs } from '../src/lib/ioc-storage.ts'

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return { getItem(key) { return values.has(key) ? values.get(key) : null }, setItem(key, value) { values.set(key, String(value)) } }
}

const valid = { id: 'ioc-1', value: '203.0.113.10', type: 'IPv4', addedAt: '2027-01-02T00:00:00.000Z', storage: 'local' }

test('IOC validator rejects malformed persisted records', () => {
  assert.equal(isPersistedIOC(valid), true)
  assert.equal(isPersistedIOC({ ...valid, type: 'COMMAND' }), false)
  assert.equal(isPersistedIOC({ ...valid, value: '' }), false)
  assert.equal(isPersistedIOC({ ...valid, addedAt: 42 }), false)
  assert.equal(isPersistedIOC([]), false)
  assert.equal(isPersistedIOC(null), false)
})

test('IOC reader filters invalid records and rejects malformed JSON', () => {
  const storage = memoryStorage({ 'blackveil.threat-iocs.v1': JSON.stringify([valid, { ...valid, id: 4 }, null]) })
  assert.deepEqual(readPersistedIOCs(storage), [valid])
  assert.deepEqual(readPersistedIOCs(memoryStorage({ 'blackveil.threat-iocs.v1': '{' })), [])
  assert.deepEqual(readPersistedIOCs(null), [])
})

test('IOC writer confirms success and excludes cloud records', () => {
  const storage = memoryStorage()
  assert.equal(writePersistedIOCs([valid, { ...valid, id: 'cloud-1', storage: 'cloud' }], storage), true)
  assert.deepEqual(JSON.parse(storage.getItem('blackveil.threat-iocs.v1')), [valid])
})

test('IOC writer returns false when storage is unavailable or quota-limited', () => {
  assert.equal(writePersistedIOCs([valid], null), false)
  const quota = { getItem() { return null }, setItem() { throw new Error('quota exceeded') } }
  assert.equal(writePersistedIOCs([valid], quota), false)
})
