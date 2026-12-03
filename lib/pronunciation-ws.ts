/**
 * Plan B transport #2: WebSocket upgrade handled in `worker/index.ts` BEFORE
 * vinext. WebSocket messages reach the Worker as the learner speaks, unlike a
 * streaming fetch body which the edge may hold until upload completes.
 *
 * Auth matches `/api/pronunciation/drill-assess`: the handshake is first
 * replayed (same cookies / Access JWT / Origin headers) against the vinext
 * route `/api/pronunciation/drill-ws-auth`, which runs `requireUserScope`, the
 * Origin/CSRF check and the account-header equivalent (`account` query param
 * must equal the session user). Only then is the socket accepted. The Azure key
 * never leaves the Worker; raw PCM is never stored.
 *
 * Protocol: client sends binary frames (s16le 16 kHz mono PCM), then the text
 * frame "end" on release. Server answers with ONE text frame
 * `{ "status": number, "body": {...} }` (same JSON as the HTTP routes) and closes.
 */
import { getTenantDb } from "@/db";
import { resolveAzureAssessmentProfile } from "./azure-pronunciation";
import { runStreamingDrillAssessment } from "./pronunciation-stream";
import type { AssessSourceKind } from "./pronunciation-assess";

export const DRILL_WS_PATH = "/api/pronunciation/drill-ws";
export const DRILL_WS_AUTH_PATH = "/api/pronunciation/drill-ws-auth";

const ALLOWED_SOURCE_KINDS = new Set<AssessSourceKind>(["catalog", "diagnostic", "drill"]);

export function isDrillWebSocketRequest(request: Request): boolean {
  return (
    request.headers.get("Upgrade")?.toLowerCase() === "websocket" &&
    new URL(request.url).pathname === DRILL_WS_PATH
  );
}

export async function handleDrillWebSocket(
  request: Request,
  env: Record<string, unknown>,
  ctx: { waitUntil(p: Promise<unknown>): void },
  authFetch: (r: Request) => Promise<Response>,
): Promise<Response> {
  const startedAt = Date.now();
  const url = new URL(request.url);
  const account = url.searchParams.get("account") ?? "";
  const sourceKind = (url.searchParams.get("kind") ?? "") as AssessSourceKind;
  const itemId = (url.searchParams.get("item") ?? "").trim();
  const profile = resolveAzureAssessmentProfile(url.searchParams.get("profile"), env);
  if (!ALLOWED_SOURCE_KINDS.has(sourceKind) || !itemId || itemId.length > 96) {
    return Response.json({ error: "invalid_assessment_target" }, { status: 400 });
  }

  // Replay the handshake's credentials against the authenticated vinext route.
  const authUrl = new URL(DRILL_WS_AUTH_PATH, url.origin);
  authUrl.searchParams.set("account", account);
  const headers = new Headers(request.headers);
  for (const h of ["upgrade", "connection", "sec-websocket-key", "sec-websocket-version", "sec-websocket-extensions", "sec-websocket-protocol"]) {
    headers.delete(h);
  }
  const authRes = await authFetch(new Request(authUrl.toString(), { method: "GET", headers }));
  if (!authRes.ok) {
    return new Response(authRes.body, { status: authRes.status, headers: authRes.headers });
  }
  const { userId } = (await authRes.json()) as { userId?: string };
  if (!userId) return Response.json({ error: "sign_in_required" }, { status: 401 });

  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  server.accept();
  // Workers default to Blob frames on compatibility dates >= 2026-03 (standard binaryType).
  try {
    (server as unknown as { binaryType: string }).binaryType = "arraybuffer";
  } catch {
    // fake/older sockets
  }

  const ingest = { first: 0, last: 0, count: 0, bytes: 0 };
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let finished = false;
  const pcm = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  const finish = () => {
    if (finished) return;
    finished = true;
    try {
      controller.close();
    } catch {
      // already closed/errored
    }
  };

  server.addEventListener("message", event => {
    const data = event.data;
    if (typeof data === "string") {
      if (data === "end") finish();
      return;
    }
    if (finished) return;
    if (!(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) return; // never silently count Blob frames
    const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array((data as ArrayBufferView).buffer, (data as ArrayBufferView).byteOffset, (data as ArrayBufferView).byteLength);
    const now = Date.now();
    if (ingest.count === 0) ingest.first = now - startedAt;
    ingest.last = now - startedAt;
    ingest.count += 1;
    ingest.bytes += bytes.byteLength;
    try {
      controller.enqueue(bytes);
    } catch {
      // consumer cancelled (e.g. max duration reached)
    }
  });
  server.addEventListener("close", () => {
    if (!finished) {
      finished = true;
      try {
        controller.error(new Error("client_closed"));
      } catch {
        // ignore
      }
    }
  });
  server.addEventListener("error", () => {
    if (!finished) {
      finished = true;
      try {
        controller.error(new Error("client_error"));
      } catch {
        // ignore
      }
    }
  });

  const reviewQueue = env.REVIEW_QUEUE as { send(msg: unknown): Promise<unknown> } | undefined;
  const run = (async () => {
    const db = getTenantDb(userId);
    const outcome = await runStreamingDrillAssessment(
      db as unknown as Parameters<typeof runStreamingDrillAssessment>[0],
      {
        userId,
        sourceKind,
        itemId,
        pcm,
        startedAt,
        env,
        profile,
        asyncPersist: { ctx, reviewQueue: reviewQueue ?? null },
      },
    );
    let status: number;
    let body: Record<string, unknown>;
    if (!outcome.ok) {
      status = outcome.status;
      body = {
        error: outcome.error,
        message: outcome.message,
        ...(outcome.degradedMode ? { degradedMode: outcome.degradedMode } : {}),
        ...(outcome.consentDisclosure ? { consentDisclosure: outcome.consentDisclosure } : {}),
        ...(outcome.retryAfter ? { retryAfter: outcome.retryAfter } : {}),
      };
    } else {
      status = 200;
      body = {
        account: userId,
        assessmentId: outcome.assessmentId,
        referenceText: outcome.referenceText,
        targetKey: outcome.targetKey,
        audioMs: outcome.audioMs,
        costMicroCny: outcome.costMicroCny,
        result: outcome.result,
        seededTargets: outcome.seededTargets,
        transport: "websocket",
        assessmentProfile: profile,
        timings: {
          ...(outcome.timings ?? {}),
          firstChunkAtWorkerMs: ingest.first,
          lastChunkAtWorkerMs: ingest.last,
          chunkCount: ingest.count,
          ingestBytes: ingest.bytes,
          colo: (request as unknown as { cf?: { colo?: string } }).cf?.colo ?? null,
        },
      };
    }
    try {
      server.send(JSON.stringify({ status, body }));
      server.close(1000, "done");
    } catch {
      // client already gone
    }
  })().catch(() => {
    try {
      server.send(JSON.stringify({ status: 500, body: { error: "stream_failed", message: "边录边传评测失败，本次未扣费。" } }));
      server.close(1011, "error");
    } catch {
      // ignore
    }
  });
  ctx.waitUntil(run);

  return new Response(null, { status: 101, webSocket: client } as ResponseInit);
}
