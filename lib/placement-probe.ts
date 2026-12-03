/**
 * Plan D: Zero-Azure-cost Placement & Egress Probe (`/api/pronunciation/placement-probe`).
 *
 * Authenticates via the same `drill-ws-auth` replay used by `/api/pronunciation/drill-ws`
 * (requireUserScope + Origin/CSRF + account match), never sends `AZURE_SPEECH_KEY`,
 * and never triggers Azure Speech billing. Measures:
 *  1. Ingress colo (`request.cf.colo`)
 *  2. Worker actual egress colo (`https://cloudflare.com/cdn-cgi/trace`)
 *  3. TCP/TLS RTT to `https://<region>.stt.speech.microsoft.com` (HEAD without key)
 *  4. D1 `SELECT 1` round-trip latency
 */
import { DRILL_WS_AUTH_PATH } from "./pronunciation-ws";

export const PLACEMENT_PROBE_PATH = "/api/pronunciation/placement-probe";
const TRACE_URL = "https://cloudflare.com/cdn-cgi/trace";
const PROBE_TIMEOUT_MS = 5_000;

export function isPlacementProbeRequest(request: Request): boolean {
  return request.method === "GET" && new URL(request.url).pathname === PLACEMENT_PROBE_PATH;
}

export function parseCloudflareTrace(text: string): { colo: string | null; loc: string | null } {
  let colo: string | null = null;
  let loc: string | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("colo=")) colo = line.slice(5).trim() || null;
    else if (line.startsWith("loc=")) loc = line.slice(4).trim() || null;
  }
  return { colo, loc };
}

type ProbeDb = {
  prepare(sql: string): { first<T = Record<string, unknown>>(): Promise<T | null> };
};

export async function handlePlacementProbe(
  request: Request,
  env: Record<string, unknown>,
  authFetch: (r: Request) => Promise<Response>,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const url = new URL(request.url);
  const account = url.searchParams.get("account") ?? "";

  // Replay auth credentials against the authenticated vinext route (same as drill-ws).
  const authUrl = new URL(DRILL_WS_AUTH_PATH, url.origin);
  authUrl.searchParams.set("account", account);
  const authRes = await authFetch(new Request(authUrl.toString(), { method: "GET", headers: request.headers }));
  if (!authRes.ok) {
    return new Response(authRes.body, { status: authRes.status, headers: authRes.headers });
  }
  const { userId } = (await authRes.json()) as { userId?: string };
  if (!userId) return Response.json({ error: "sign_in_required" }, { status: 401 });

  const ingressColo = (request as unknown as { cf?: { colo?: string } }).cf?.colo ?? null;
  const region = typeof env.AZURE_SPEECH_REGION === "string" && env.AZURE_SPEECH_REGION.trim()
    ? env.AZURE_SPEECH_REGION.trim()
    : "westus2";
  const azureHost = typeof env.AZURE_SPEECH_ENDPOINT === "string" && env.AZURE_SPEECH_ENDPOINT.trim()
    ? env.AZURE_SPEECH_ENDPOINT.trim().replace(/\/$/, "")
    : `https://${region}.stt.speech.microsoft.com`;

  const tracePromise = (async () => {
    const t0 = Date.now();
    try {
      const res = await fetchImpl(TRACE_URL, { method: "GET", signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
      const text = await res.text();
      return { ...parseCloudflareTrace(text), traceMs: Date.now() - t0, ok: res.ok };
    } catch (err) {
      return { colo: null, loc: null, traceMs: Date.now() - t0, ok: false, error: err instanceof Error ? err.message : "trace_failed" };
    }
  })();

  const azureRttPromise = (async () => {
    const t0 = Date.now();
    try {
      // Unauthenticated HEAD hits Azure Speech TLS terminator with zero billing and zero secret exposure.
      const res = await fetchImpl(`${azureHost}/speech/recognition/conversation/cognitiveservices/v1`, {
        method: "HEAD",
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      });
      return { rttMs: Date.now() - t0, httpStatus: res.status, ok: true };
    } catch (err) {
      return { rttMs: Date.now() - t0, httpStatus: null, ok: false, error: err instanceof Error ? err.message : "azure_probe_failed" };
    }
  })();

  const d1Promise = (async () => {
    const db = env.DB as ProbeDb | undefined;
    if (!db || typeof db.prepare !== "function") return { pingMs: null, ok: false };
    const t0 = Date.now();
    try {
      await db.prepare("SELECT 1 AS ok").first();
      return { pingMs: Date.now() - t0, ok: true };
    } catch (err) {
      return { pingMs: Date.now() - t0, ok: false, error: err instanceof Error ? err.message : "d1_ping_failed" };
    }
  })();

  const [trace, azureRtt, d1] = await Promise.all([tracePromise, azureRttPromise, d1Promise]);
  return Response.json(
    {
      account: userId,
      ingressColo,
      egressColo: trace.colo,
      egressLoc: trace.loc,
      placementDiverged: Boolean(ingressColo && trace.colo && ingressColo !== trace.colo),
      traceMs: trace.traceMs,
      azureRegion: region,
      azureRttMs: azureRtt.rttMs,
      azureProbeStatus: azureRtt.httpStatus,
      d1PingMs: d1.pingMs,
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
