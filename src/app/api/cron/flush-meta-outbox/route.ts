import { type NextRequest, NextResponse } from "next/server";

import { claimAndFlushMetaCapiOutbox } from "@/lib/integrations/meta/capi-service";
import { safePublicErrorMessage } from "@/lib/security/html-csv-sanitize";

import crypto from "node:crypto";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b) return false;
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function authorizeCronRequest(request: NextRequest): boolean {
  const cronSecret = (process.env.CRON_SECRET || process.env.ADMIN_SESSION_SECRET || "").trim();
  if (!cronSecret) return false;

  const provided = (
    request.headers.get("x-cron-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    ""
  ).trim();

  return timingSafeEqualStr(cronSecret, provided);
}

async function handleOutboxFlush(request: NextRequest) {
  if (!authorizeCronRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  try {
    const flushResult = await claimAndFlushMetaCapiOutbox({ limit: 25, timeBudgetMs: 12_000 });
    return NextResponse.json(
      {
        success: true,
        executedAt: new Date().toISOString(),
        flushResult,
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.warn("[Cron /api/cron/flush-meta-outbox] flush failed:", safePublicErrorMessage(err, "flush failed"));
    return NextResponse.json(
      { success: false, error: safePublicErrorMessage(err, "Meta CAPI outbox flush failed") },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function GET(request: NextRequest) {
  return handleOutboxFlush(request);
}

export async function POST(request: NextRequest) {
  return handleOutboxFlush(request);
}
