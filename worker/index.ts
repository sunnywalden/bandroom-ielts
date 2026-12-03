import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { runRetention } from "../lib/retention";
import { aggregateTenantMetrics } from "@/lib/metrics";
import { cloudExecutorMode, processWorkplaceQueueBatch, type QueueTaskMessage } from "../lib/executor/cloud-review";
import { handlePlacementProbe, isPlacementProbeRequest } from "../lib/placement-probe";
import {
  type AtomicD1,
  type DrillSettleQueueMessage,
  isDrillSettleQueueMessage,
  processDrillSettleQueueMessages,
} from "../lib/pronunciation-async-settle";
import { handleDrillWebSocket, isDrillWebSocketRequest } from "../lib/pronunciation-ws";
import { findDueWorkplaceTasks, type ReviewTaskDb } from "../lib/review-tasks";

const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    if (isPlacementProbeRequest(request)) {
      // Plan D zero-Azure-cost egress/RTT probe (authenticated via drill-ws-auth).
      return runWithConnectorBinding(binding, () =>
        handlePlacementProbe(request, env as unknown as Record<string, unknown>, r => handler.fetch(r, env, ctx)),
      );
    }
    if (isDrillWebSocketRequest(request)) {
      // Plan B WebSocket upgrade: authenticated via a replayed handshake against
      // /api/pronunciation/drill-ws-auth (requireUserScope + Origin + account).
      return runWithConnectorBinding(binding, () =>
        handleDrillWebSocket(request, env as unknown as Record<string, unknown>, ctx, r => handler.fetch(r, env, ctx)),
      );
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },

  // MT-3 daily retention sweep (wrangler.own.jsonc `triggers.crons`). The
  // scheduled context has no request scope, so use the env bindings directly
  // instead of the request-scoped `getDb()`.
  scheduled(controller: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    // The daily cron owns retention/metrics. The minute sweep below is the
    // safety net for review retries: any task that a queue delivery skipped
    // (runner backoff, lease expiry, circuit open, DLQ) is re-enqueued within
    // a minute instead of waiting for the next day's 03:00 run.
    const daily = controller.cron === "0 3 * * *";
    if (daily) {
      if (!env.DB || !env.BUCKET) {
        console.error("retention: DB or BUCKET binding unavailable; skipping purge");
      } else {
        ctx.waitUntil(
          runRetention(env.DB, env.BUCKET, Date.now()).catch(error => {
            console.error("retention: scheduled purge failed", error);
          }),
        );
      }

      // MT-4: per-tenant metrics aggregation runs alongside retention. It only
      // needs D1, so it still runs when the R2 binding is absent.
      if (env.DB) {
        ctx.waitUntil(
          aggregateTenantMetrics(env.DB, Date.now()).catch(error => {
            console.error("metrics: scheduled aggregation failed", error);
          }),
        );
      } else {
        console.error("metrics: DB binding unavailable; skipping aggregation");
      }
    }

    if (env.DB) {
      const execMode = cloudExecutorMode(env);
      if (env.REVIEW_QUEUE && (execMode === "cloud" || execMode === "hybrid")) {
        const queue = env.REVIEW_QUEUE;
        const db = env.DB as unknown as ReviewTaskDb;
        ctx.waitUntil(
          findDueWorkplaceTasks(db, Date.now(), 50)
            .then(due => Promise.all(due.map(t => queue.send({ taskId: t.id, userId: t.userId }))))
            .catch(error => {
              console.error("workplace queue sweep failed", error);
            }),
        );
      }
    }
  },

  async queue(batch: MessageBatch<QueueTaskMessage | DrillSettleQueueMessage>, env: Cloudflare.Env, _ctx: ExecutionContext) {
    const drillMessages: Message<DrillSettleQueueMessage>[] = [];
    const workplaceMessages: Message<QueueTaskMessage>[] = [];
    for (const msg of batch.messages) {
      if (isDrillSettleQueueMessage(msg.body)) {
        drillMessages.push(msg as Message<DrillSettleQueueMessage>);
      } else {
        workplaceMessages.push(msg as Message<QueueTaskMessage>);
      }
    }
    if (drillMessages.length > 0 && env.DB) {
      await processDrillSettleQueueMessages(drillMessages, { d1: env.DB as unknown as AtomicD1 });
    }
    if (workplaceMessages.length > 0) {
      await processWorkplaceQueueBatch(
        { ...batch, messages: workplaceMessages } as MessageBatch<QueueTaskMessage>,
        env,
      );
    }
  },
};

export default worker;
