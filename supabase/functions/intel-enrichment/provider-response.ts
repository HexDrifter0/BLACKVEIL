export class ProviderResponseTooLargeError extends Error {
  constructor() {
    super("provider_response_too_large");
    this.name = "ProviderResponseTooLargeError";
  }
}

export class ProviderResponseInvalidJsonError extends Error {
  constructor() {
    super("provider_invalid_json");
    this.name = "ProviderResponseInvalidJsonError";
  }
}

const ALLOWED_PROVIDER_ORIGINS = new Set([
  "https://api.shodan.io",
  "https://api.platform.censys.io",
  "https://api.abuseipdb.com",
  "https://www.virustotal.com",
]);

function assertAllowedProviderUrl(value: string): void {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" || !ALLOWED_PROVIDER_ORIGINS.has(parsed.origin)) {
      throw new Error("provider_origin_not_allowed");
    }
  } catch (error) {
    if (error instanceof Error && error.message === "provider_origin_not_allowed") throw error;
    throw new Error("provider_origin_not_allowed");
  }
}

export type ProviderRequestOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  fetcher?: typeof fetch;
};

export async function readBoundedProviderJson<T = unknown>(
  response: Response,
  maxBytes = 512 * 1024,
): Promise<T> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError("maxBytes must be a positive safe integer");
  }

  if (!response.ok) {
    try {
      await response.body?.cancel();
    } catch {
      // Preserve the safe HTTP status error even if cancellation fails.
    }
    throw new Error("Provider HTTP " + response.status);
  }

  const contentLength = response.headers.get("content-length");
  if (contentLength && /^\d+$/.test(contentLength) && Number(contentLength) > maxBytes) {
    try {
      await response.body?.cancel();
    } catch {
      // The size limit still applies if cancellation fails.
    }
    throw new ProviderResponseTooLargeError();
  }

  let bytes: Uint8Array;
  if (!response.body) {
    bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > maxBytes) throw new ProviderResponseTooLargeError();
  } else {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          try {
            await reader.cancel();
          } catch {
            // The size limit still applies if cancellation fails.
          }
          throw new ProviderResponseTooLargeError();
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  }

  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as T;
  } catch {
    throw new ProviderResponseInvalidJsonError();
  }
}

export async function requestProviderJson<T = unknown>(
  url: string,
  init: RequestInit = {},
  options: ProviderRequestOptions = {},
): Promise<T> {
  assertAllowedProviderUrl(url);
  const timeoutMs = options.timeoutMs ?? 9000;
  const maxBytes = options.maxBytes ?? 512 * 1024;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1) {
    throw new RangeError("timeoutMs must be a positive safe integer");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const fetcher = options.fetcher ?? fetch;
  try {
    const response = await fetcher(url, { ...init, redirect: "error", signal: controller.signal });
    return await readBoundedProviderJson<T>(response, maxBytes);
  } catch (error) {
    if (controller.signal.aborted) {
      throw new DOMException("Provider request timed out", "TimeoutError");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
