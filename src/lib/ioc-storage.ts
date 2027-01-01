const IOC_TYPES = new Set(['URL', 'IPv4', 'HASH', 'DOMAIN', 'UNKNOWN'])

export function isPersistedIOC(value: unknown): value is {
  id: string
  value: string
  type: 'URL' | 'IPv4' | 'HASH' | 'DOMAIN' | 'UNKNOWN'
  addedAt: string
  enrichment?: string
  storage?: 'cloud' | 'local'
} {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return typeof record.id === 'string'
    && record.id.length > 0
    && typeof record.value === 'string'
    && record.value.length > 0
    && typeof record.type === 'string'
    && IOC_TYPES.has(record.type)
    && typeof record.addedAt === 'string'
    && (record.enrichment === undefined || typeof record.enrichment === 'string')
    && (record.storage === undefined || record.storage === 'cloud' || record.storage === 'local')
}
