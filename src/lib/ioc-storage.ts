export type IOCRecord = {
  id: string
  value: string
  type: 'URL' | 'IPv4' | 'HASH' | 'DOMAIN' | 'UNKNOWN'
  addedAt: string
  enrichment?: string
  storage?: 'cloud' | 'local'
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

function browserStorage(): StorageLike | null {
  try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null }
}

export function isPersistedIOC(value: unknown): value is IOCRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return typeof record.id === 'string' && record.id.length > 0
    && typeof record.value === 'string' && record.value.length > 0
    && typeof record.type === 'string'
    && ['URL', 'IPv4', 'HASH', 'DOMAIN', 'UNKNOWN'].includes(record.type)
    && typeof record.addedAt === 'string'
    && (record.enrichment === undefined || typeof record.enrichment === 'string')
    && (record.storage === undefined || record.storage === 'cloud' || record.storage === 'local')
}

export function readPersistedIOCs(storage: StorageLike | null = browserStorage()): IOCRecord[] {
  if (!storage) return []
  try {
    const raw = storage.getItem('blackveil.threat-iocs.v1')
    if (raw === null) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isPersistedIOC) : []
  } catch { return [] }
}

export function writePersistedIOCs(items: readonly unknown[], storage: StorageLike | null = browserStorage()): boolean {
  if (!storage) return false
  try {
    const serialized = JSON.stringify(items.filter(isPersistedIOC).filter(item => item.storage !== 'cloud'))
    storage.setItem('blackveil.threat-iocs.v1', serialized)
    return true
  } catch { return false }
}
