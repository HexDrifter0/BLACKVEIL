const SAFE_PROVIDER_HTTP_ERROR = /^Provider HTTP ([1-5][0-9]{2})$/;

export function safeProviderErrorCode(error: unknown): string {
  if (!(error instanceof Error)) return "provider_error";

  if (error.name === "ProviderResponseTooLargeError") return "provider_response_too_large";
  if (error.name === "ProviderResponseInvalidJsonError") return "provider_invalid_json";
  if (error.message === "provider_origin_not_allowed") return "provider_origin_not_allowed";

  if (error.name === "TimeoutError" || error.name === "AbortError") {
    return "provider_timeout";
  }

  const httpStatus = SAFE_PROVIDER_HTTP_ERROR.exec(error.message);
  if (httpStatus) return `provider_http_${httpStatus[1]}`;

  // Never return arbitrary fetch/runtime messages: some provider URLs contain
  // API credentials (for example, the Shodan key query parameter).
  return "provider_error";
}
