export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

function browserStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function readJson<T>(key: string, fallback: T, storage: StorageLike | null = browserStorage()): T {
  if (!storage) return fallback
  try {
    const raw = storage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function readJsonArray<T>(key: string, storage?: StorageLike | null): T[] {
  const value = readJson<unknown>(key, [], storage)
  return Array.isArray(value) ? value as T[] : []
}

export function readJsonStringArray(key: string, storage?: StorageLike | null): string[] {
  return readJsonArray<unknown>(key, storage).filter((value): value is string => typeof value === 'string')
}

export function readJsonRecord(key: string, storage?: StorageLike | null): Record<string, unknown> {
  const value = readJson<unknown>(key, {}, storage)
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return value as Record<string, unknown>
}

export function writeJson(key: string, value: unknown, storage: StorageLike | null = browserStorage()): boolean {
  if (!storage) return false
  try {
    const serialized = JSON.stringify(value)
    if (serialized === undefined) return false
    storage.setItem(key, serialized)
    return true
  } catch {
    // Storage can be disabled, quota-limited, or unavailable in private contexts.
    return false
  }
}
