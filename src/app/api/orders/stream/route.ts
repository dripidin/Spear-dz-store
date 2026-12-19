import type { NextRequest } from "next/server";

import { verifyAdminSession } from "@/lib/auth/admin-auth";
import { getDatabaseClient, isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

const STREAM_MAX_LIFETIME_MS = 55_000;
const POLL_INTERVAL_MS = 3_000;
const HEARTBEAT_INTERVAL_MS = 15_000;

async function readOrdersWatermark(): Promise<string> {
  if (!isDatabaseConfigured()) return "unconfigured";
  const db = getDatabaseClient();
  const [countRes, updRes, crtRes] = await Promise.all([
    db.from("orders").select("id", { count: "exact", head: true }),
    db.from("orders").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("orders").select("created_at").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (countRes.error) throw new Error(countRes.error.message);
  if (updRes.error) throw new Error(updRes.error.message);
  if (crtRes.error) throw new Error(crtRes.error.message);

  const total = Number(countRes.count ?? 0);
  const upd = updRes.data?.updated_at ? String(updRes.data.updated_at) : "";
  const crt = crtRes.data?.created_at ? String(crtRes.data.created_at) : "";
  return `${total}|${upd}|${crt}`;
}

export async function GET(request: NextRequest) {
  if (!(await verifyAdminSession(request))) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      let lastWatermark = await readOrdersWatermark().catch(() => "init");
      let lastHeartbeat = Date.now();
      const startedAt = Date.now();

      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      safeEnqueue(`event: connected\ndata: ${JSON.stringify({ watermark: lastWatermark, ts: Date.now() })}\n\n`);

      const intervalId = setInterval(async () => {
        if (closed) {
          clearInterval(intervalId);
          return;
        }

        if (Date.now() - startedAt >= STREAM_MAX_LIFETIME_MS) {
          closed = true;
          clearInterval(intervalId);
          try {
            controller.close();
          } catch {
            // already closed
          }
          return;
        }

        try {
          const nextWatermark = await readOrdersWatermark();
          if (closed) return;

          if (nextWatermark !== lastWatermark) {
            lastWatermark = nextWatermark;
            safeEnqueue(
              `event: orders_changed\ndata: ${JSON.stringify({ watermark: nextWatermark, ts: Date.now() })}\n\n`,
            );
            lastHeartbeat = Date.now();
          } else if (Date.now() - lastHeartbeat >= HEARTBEAT_INTERVAL_MS) {
            safeEnqueue(`: keepalive ${Date.now()}\n\n`);
            lastHeartbeat = Date.now();
          }
        } catch {
          // Transient DB read blip; next tick or browser reconnect handles recovery
        }
      }, POLL_INTERVAL_MS);

      const onAbort = () => {
        if (closed) return;
        closed = true;
        clearInterval(intervalId);
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      request.signal.addEventListener("abort", onAbort, { once: true });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
