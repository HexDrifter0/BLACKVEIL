import { classifyIndicator, isPublicIndicator } from "./indicator.ts";

const DNS_RECORD_TYPES = new Set(["A", "AAAA", "MX", "TXT", "NS", "CNAME"]);

export function getPublicDnsQueryUrl(value: string, recordType: string): string | null {
  const domain = value.trim().toLowerCase().replace(/\.$/, "");
  const type = recordType.trim().toUpperCase();
  const kind = classifyIndicator(domain);

  if (kind !== "domain" || !isPublicIndicator(domain, kind) || !DNS_RECORD_TYPES.has(type)) {
    return null;
  }

  return "https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(domain) + "&type=" + type;
}


export type PublicJsonFetchOptions = {
  timeoutMs?: number
  maxBytes?: number
  fetcher?: typeof fetch
}

const DEFAULT_PUBLIC_LOOKUP_TIMEOUT_MS = 10_000
const DEFAULT_PUBLIC_LOOKUP_MAX_BYTES = 512 * 1024

function parsePublicJson<T>(bytes: Uint8Array): T {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return JSON.parse(text) as T
  } catch {
    throw new Error('public_lookup_invalid_json')
  }
}

/**
 * Fetches JSON from a fixed public intelligence provider with a hard timeout
 * and a streaming response-size cap. Runtime/network errors are deliberately
 * reduced to stable codes so provider URLs or query values are not echoed.
 */
export async function fetchPublicJson<T = unknown>(
  url: string,
  init: RequestInit = {},
  options: PublicJsonFetchOptions = {},
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_PUBLIC_LOOKUP_TIMEOUT_MS
  const maxBytes = options.maxBytes ?? DEFAULT_PUBLIC_LOOKUP_MAX_BYTES
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1
    || !Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new Error('public_lookup_invalid_limits')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  const fetcher = options.fetcher ?? fetch

  try {
    const response = await fetcher(url, { ...init, signal: controller.signal })
    if (!response.ok) throw new Error('public_lookup_http_' + response.status)

    const declaredLength = response.headers.get('content-length')
    if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > maxBytes) {
      try { await response.body?.cancel() } catch { /* response is already being discarded */ }
      throw new Error('public_lookup_response_too_large')
    }

    if (!response.body) {
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (bytes.byteLength > maxBytes) throw new Error('public_lookup_response_too_large')
      return parsePublicJson<T>(bytes)
    }

    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let totalBytes = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        totalBytes += value.byteLength
        if (totalBytes > maxBytes) {
          try { await reader.cancel() } catch { /* response is already being discarded */ }
          throw new Error('public_lookup_response_too_large')
        }
        chunks.push(value)
      }
    } finally {
      reader.releaseLock()
    }

    const body = new Uint8Array(totalBytes)
    let offset = 0
    for (const chunk of chunks) {
      body.set(chunk, offset)
      offset += chunk.byteLength
    }
    return parsePublicJson<T>(body)
  } catch (error) {
    if (controller.signal.aborted) throw new Error('public_lookup_timeout')
    if (error instanceof Error && error.message.startsWith('public_lookup_')) throw error
    throw new Error('public_lookup_failed')
  } finally {
    clearTimeout(timeout)
  }
}

export function formatPublicLookupError(error: unknown): string {
  const code = error instanceof Error ? error.message : ''
  if (code === 'public_lookup_timeout') return 'La consulta pública ha superado el límite de tiempo.'
  if (code === 'public_lookup_response_too_large') return 'La respuesta del proveedor supera el límite permitido; se ha detenido la descarga.'
  if (code === 'public_lookup_invalid_json') return 'El proveedor devolvió una respuesta JSON no válida.'
  if (code === 'public_lookup_failed') return 'No se pudo completar la consulta al proveedor público.'
  if (code.startsWith('public_lookup_http_')) return 'El proveedor respondió HTTP ' + code.slice('public_lookup_http_'.length) + '.'
  if (code === 'public_lookup_invalid_limits') return 'La configuración del límite de consulta no es válida.'
  return code || 'Error inesperado durante la consulta pública.'
}
