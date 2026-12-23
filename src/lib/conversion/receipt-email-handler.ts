/**
 * SPEAR DZ — Optional Post-Purchase Email Marketing Opt-In Handler
 *
 * Verifies short-lived HMAC receipt token bound to `orderNumber`, validates email format,
 * and stores customer email + explicit marketing consent in `orders.metadata`.
 * NEVER emits a duplicate Meta `Purchase` event.
 *
 * SERVER-ONLY MODULE.
 */

import { type NextRequest, NextResponse } from "next/server";

import { z } from "zod";

import { verifyReceiptEmailToken } from "@/lib/conversion/receipt-email-token";
import { getDatabaseClient } from "@/lib/db";
import { normalizeEmailForMeta } from "@/lib/integrations/meta/algeria-geo-meta";
import { extractTrustedClientIp } from "@/lib/security/client-ip";

const OPTIN_RATE_WINDOW_MS = 60_000;
const OPTIN_RATE_MAX_REQ = 15;
const OPTIN_RATE_MAX_BUCKETS = 2_000;

const receiptEmailSchema = z.object({
  orderNumber: z.string().trim().min(4).max(80),
  token: z.string().trim().min(16).max(512),
  email: z.string().trim().min(5).max(254),
  marketingConsent: z.literal(true),
});

function getRateMap(): Map<string, number[]> {
  const g = globalThis as { __spearReceiptEmailRateMap?: Map<string, number[]> };
  g.__spearReceiptEmailRateMap ??= new Map();
  return g.__spearReceiptEmailRateMap;
}

function isRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const cutoff = now - OPTIN_RATE_WINDOW_MS;
  const store = getRateMap();

  for (const [key, timestamps] of store.entries()) {
    const fresh = timestamps.filter((ts) => ts > cutoff);
    if (fresh.length === 0) store.delete(key);
    else if (fresh.length !== timestamps.length) store.set(key, fresh);
  }

  if (!store.has(ipKey) && store.size >= OPTIN_RATE_MAX_BUCKETS) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }

  const existing = (store.get(ipKey) ?? []).filter((ts) => ts > cutoff);
  if (existing.length >= OPTIN_RATE_MAX_REQ) {
    store.set(ipKey, existing);
    return true;
  }
  existing.push(now);
  store.set(ipKey, existing);
  return false;
}

export interface ReceiptEmailDbAdapter {
  findOrderByNumber(orderNumber: string): Promise<{ id: string; metadata: Record<string, unknown> } | null>;
  updateOrderMetadata(id: string, nextMetadata: Record<string, unknown>): Promise<boolean>;
}

const defaultDbAdapter: ReceiptEmailDbAdapter = {
  async findOrderByNumber(orderNumber: string) {
    const db = getDatabaseClient();
    const { data, error } = await db.from("orders").select("id, metadata").eq("order_id", orderNumber).maybeSingle();
    if (error || !data) return null;
    const meta =
      data.metadata && typeof data.metadata === "object" && !Array.isArray(data.metadata)
        ? (data.metadata as Record<string, unknown>)
        : {};
    return { id: String(data.id), metadata: meta };
  },
  async updateOrderMetadata(id: string, nextMetadata: Record<string, unknown>) {
    const db = getDatabaseClient();
    const { error } = await db
      .from("orders")
      .update({
        metadata: nextMetadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    return !error;
  },
};

export interface HandleReceiptEmailOptions {
  dbAdapter?: ReceiptEmailDbAdapter;
  skipRateLimit?: boolean;
}

export async function handleReceiptEmailRequest(
  request: NextRequest | Request,
  options: HandleReceiptEmailOptions = {},
): Promise<NextResponse> {
  const nextReq = request as NextRequest;
  const ipBucket =
    typeof nextReq.headers?.get === "function"
      ? extractTrustedClientIp({ headers: nextReq.headers } as NextRequest)
      : "unattributed-client";

  if (!options.skipRateLimit && isRateLimited(ipBucket)) {
    return NextResponse.json({ success: false, error: "يرجى المحاولة بعد قليل." }, { status: 429 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "طلب غير صالح." }, { status: 400 });
  }

  const parsed = receiptEmailSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "يرجى إدخال بريد إلكتروني صحيح والموافقة على تلقي العروض والتحديثات." },
      { status: 400 },
    );
  }

  const { orderNumber, token, email } = parsed.data;
  const verified = verifyReceiptEmailToken(token, orderNumber);
  if (!verified) {
    return NextResponse.json(
      { success: false, error: "انتهت صلاحية رابط تسجيل البريد الإلكتروني أو أنه غير صالح." },
      { status: 403 },
    );
  }

  const normalizedEmail = normalizeEmailForMeta(email);
  if (!normalizedEmail) {
    return NextResponse.json({ success: false, error: "صيغة البريد الإلكتروني غير صحيحة." }, { status: 400 });
  }

  const db = options.dbAdapter ?? defaultDbAdapter;
  const orderRow = await db.findOrderByNumber(verified.orderNumber);
  if (!orderRow) {
    return NextResponse.json({ success: false, error: "تعذر العثور على الطلبية." }, { status: 404 });
  }

  const nextMeta: Record<string, unknown> = {
    ...orderRow.metadata,
    customerEmail: normalizedEmail,
    emailMarketingOptIn: true,
    emailOptInAt: new Date().toISOString(),
    emailOptInSource: "confirmation_page",
  };

  const saved = await db.updateOrderMetadata(orderRow.id, nextMeta);
  if (!saved) {
    return NextResponse.json({ success: false, error: "تعذر حفظ البريد الإلكتروني حالياً." }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    orderNumber: verified.orderNumber,
    emailSaved: true,
  });
}
