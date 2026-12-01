import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { classifyIndicator, isPublicIndicator } from "./indicator.ts";
import { buildCorsHeaders, isAllowedOrigin } from "./cors.ts";
import { safeProviderErrorCode } from "./provider-errors.ts";
import { readJsonRequestBody, RequestBodyTooLargeError } from "./request-body.ts";

const configuredOrigins = Deno.env.get("BLACKVEIL_ALLOWED_ORIGINS");

function corsHeaders(req: Request): Headers {
  return buildCorsHeaders(req.headers.get("Origin"), configuredOrigins);
}

function reply(req: Request, status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(req) });
}

function readKeyMap(name: string): Record<string, string> {
  const raw = Deno.env.get(name);
  if (!raw) return {};

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

async function requestJson(url: string, init: RequestInit = {}) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(9000) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("Provider HTTP " + response.status);
  return body;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (!isAllowedOrigin(origin, configuredOrigins)) {
    return reply(req, 403, { error: "origin_not_allowed" });
  }

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  if (req.method !== "POST") return reply(req, 405, { error: "method_not_allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKeys = readKeyMap("SUPABASE_PUBLISHABLE_KEYS");
  const anonKey = publishableKeys.default;
  const authorization = req.headers.get("Authorization");

  if (!supabaseUrl || !anonKey) return reply(req, 503, { error: "server_configuration_missing" });
  if (!authorization) return reply(req, 401, { error: "authentication_required" });

  const supabase = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return reply(req, 401, { error: "invalid_session" });

  let payload: Record<string, unknown>;
  try {
    payload = await readJsonRequestBody(req, 4096);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return reply(req, 413, { error: "payload_too_large", max_bytes: 4096 });
    }
    return reply(req, 400, { error: "invalid_json" });
  }
  const indicator = typeof payload.indicator === "string" ? payload.indicator.trim().toLowerCase() : "";
  const kind = classifyIndicator(indicator);
  if (!kind) return reply(req, 400, { error: "invalid_indicator", accepted: "IPv4, public domain, MD5/SHA1/SHA256 hash" });
  if (!isPublicIndicator(indicator, kind)) {
    return reply(req, 400, {
      error: "non_public_indicator",
      message: "Private, loopback, reserved and local-only indicators are not sent to external providers.",
    });
  }

  const secretKeys = readKeyMap("SUPABASE_SECRET_KEYS");
  const serviceKey = secretKeys.default;
  if (!serviceKey) return reply(req, 503, { error: "server_configuration_missing" });
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  // Quota consumption is serialized in PostgreSQL. A count-then-insert sequence
  // in the Edge Function would allow concurrent requests to exceed the limit.
  let rateAllowed: boolean;
  try {
    const { data, error } = await admin.rpc("consume_intel_request", {
      p_user_id: authData.user.id,
      p_limit: 5,
      p_window_seconds: 60,
    });
    if (error || typeof data !== "boolean") {
      console.error("intel-enrichment rate-limit RPC failed", error?.code ?? "invalid_rpc_response");
      return reply(req, 503, { error: "rate_limit_unavailable" });
    }
    rateAllowed = data;
  } catch (error) {
    console.error("intel-enrichment rate-limit RPC threw", error instanceof Error ? error.name : "unknown");
    return reply(req, 503, { error: "rate_limit_unavailable" });
  }

  if (!rateAllowed) return reply(req, 429, { error: "rate_limit_exceeded", limit: "5 requests per minute" });

  // Persist the user's intent before any external provider request. If the
  // later completion event cannot be written, this start event still proves
  // that an authenticated enrichment request was initiated.
  try {
    const { error: auditStartError } = await supabase.from("audit_events").insert({
      user_id: authData.user.id,
      event_type: "threat_intelligence.enrichment_requested",
      resource_type: "indicator",
      resource_id: indicator,
      metadata: { indicator_type: kind, phase: "started" },
    });
    if (auditStartError) {
      console.error("intel-enrichment request audit persistence failed", auditStartError.code ?? "unknown");
      return reply(req, 503, { error: "audit_persistence_failed" });
    }
  } catch (error) {
    console.error("intel-enrichment request audit persistence threw", error instanceof Error ? error.name : "unknown");
    return reply(req, 503, { error: "audit_persistence_failed" });
  }

  const results: Record<string, unknown> = {};
  const run = async (name: string, keyNames: string[], operation: () => Promise<unknown>) => {
    if (keyNames.some(key => !Deno.env.get(key))) {
      results[name] = { status: "not_configured", required_secrets: keyNames };
      return;
    }
    try {
      results[name] = { status: "ok", data: await operation() };
    } catch (error) {
      const safeError = safeProviderErrorCode(error);
      console.error(`intel-enrichment provider ${name} failed`, safeError);
      results[name] = { status: "error", message: safeError };
    }
  };

  if (kind === "ip") {
    await run("Shodan", ["SHODAN_API_KEY"], async () => {
      const key = Deno.env.get("SHODAN_API_KEY")!;
      const d = await requestJson("https://api.shodan.io/shodan/host/" + encodeURIComponent(indicator) + "?key=" + encodeURIComponent(key));
      return { ip_str: d.ip_str, hostnames: d.hostnames, ports: d.ports, org: d.org, isp: d.isp, country_name: d.country_name, last_update: d.last_update, vulns: d.vulns };
    });
    await run("Censys", ["CENSYS_API_TOKEN"], async () => {
      const d = await requestJson("https://api.platform.censys.io/v3/global/asset/host/" + encodeURIComponent(indicator), {
        headers: { Authorization: "Bearer " + Deno.env.get("CENSYS_API_TOKEN")!, Accept: "application/vnd.censys.api.v3.host.v1+json" }
      });
      return d;
    });
    await run("AbuseIPDB", ["ABUSEIPDB_API_KEY"], async () => {
      const d = await requestJson("https://api.abuseipdb.com/api/v2/check?ipAddress=" + encodeURIComponent(indicator) + "&maxAgeInDays=90", { headers: { Key: Deno.env.get("ABUSEIPDB_API_KEY")!, Accept: "application/json" } });
      return d.data;
    });
  }

  await run("VirusTotal", ["VIRUSTOTAL_API_KEY"], async () => {
    const endpoint = kind === "ip" ? "ip_addresses/" : kind === "domain" ? "domains/" : "files/";
    const d = await requestJson("https://www.virustotal.com/api/v3/" + endpoint + encodeURIComponent(indicator), { headers: { "x-apikey": Deno.env.get("VIRUSTOTAL_API_KEY")!, Accept: "application/json" } });
    const a = d.data?.attributes ?? {};
    return { id: d.data?.id, type: d.data?.type, reputation: a.reputation, last_analysis_stats: a.last_analysis_stats, categories: a.categories, last_analysis_date: a.last_analysis_date, total_votes: a.total_votes };
  });

  const statuses = Object.fromEntries(Object.entries(results).map(([key, value]: [string, any]) => [key, value.status]));
  try {
    const { error: auditError } = await supabase.from("audit_events").insert({
      user_id: authData.user.id,
      event_type: "threat_intelligence.enriched",
      resource_type: "indicator",
      resource_id: indicator,
      metadata: { indicator_type: kind, provider_status: statuses },
    });
    if (auditError) {
      console.error("intel-enrichment audit persistence failed", auditError.code ?? "unknown");
      return reply(req, 503, { error: "audit_persistence_failed" });
    }
  } catch (error) {
    console.error("intel-enrichment audit persistence threw", error instanceof Error ? error.name : "unknown");
    return reply(req, 503, { error: "audit_persistence_failed" });
  }

  return reply(req, 200, { indicator, indicator_type: kind, results });
});
