/**
 * Spear DZ — Abandoned Checkout Capture & Recovery Engine
 *
 * Captures incomplete COD checkout drafts once a valid mobile prefix/number is typed,
 * auto-marks drafts as recovered when an order completes, and exposes masked phone views
 * to Confirmation Staff while giving Admin recovery controls.
 */

import { getDatabaseClient, isDatabaseConfigured, isUsingMockDatabaseClient } from "@/lib/db";
import { maskPhoneForPrivacy } from "@/lib/types/checkout";

import crypto from "node:crypto";

export type AbandonedOrderStatus = "abandoned" | "recovered" | "dismissed";

export interface AbandonedOrderRecord {
  id: string;
  storeId: string;
  draftKey: string;
  customerName: string;
  customerPhone: string;
  customerPhoneMasked: string;
  wilayaCode: number;
  wilayaName: string;
  communeName: string;
  packId: string;
  productName: string;
  variantLabel: string;
  estimatedTotalDzd: number;
  status: AbandonedOrderStatus;
  recoveredOrderId: string | null;
  sourceUrl: string | null;
  utmCampaign: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RecordAbandonedDraftInput {
  storeId?: string;
  draftKey: string;
  customerName?: string;
  customerPhone: string;
  wilayaCode?: number;
  wilayaName?: string;
  communeName?: string;
  packId?: string;
  productName?: string;
  variantLabel?: string;
  estimatedTotalDzd?: number;
  sourceUrl?: string;
  utmCampaign?: string;
}

const g = globalThis as {
  __orvaAbandonedMemory?: Map<string, AbandonedOrderRecord>;
  __orvaAbandonedDbDisabled?: boolean;
};

function defaultStoreId(): string {
  return (process.env.NEXT_PUBLIC_STORE_ID || process.env.STORE_ID || "spear_dz").trim() || "spear_dz";
}

function getMemoryStore(): Map<string, AbandonedOrderRecord> {
  g.__orvaAbandonedMemory ??= new Map();
  return g.__orvaAbandonedMemory;
}

export function __testResetAbandonedMemoryStore(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("__testResetAbandonedMemoryStore is forbidden in production");
  }
  getMemoryStore().clear();
  g.__orvaAbandonedDbDisabled = false;
}

function isDevDbConnectionFailure(err: unknown): boolean {
  if (process.env.NODE_ENV === "production") return false;
  const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code?: unknown }).code) : "";
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null && "message" in err
        ? String((err as { message?: unknown }).message)
        : String(err ?? "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "ETIMEDOUT" ||
    /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|fetch failed|does not exist|Could not find the table/i.test(msg)
  );
}

function isDbReady(): boolean {
  return !g.__orvaAbandonedDbDisabled && !isUsingMockDatabaseClient() && isDatabaseConfigured();
}

export function normalizeCapturedPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (/^(05|06|07)\d{6,8}$/.test(digits)) {
    return digits;
  }
  return null;
}

function cleanText(raw: unknown, maxLen: number): string {
  return String(raw ?? "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLen);
}

function mapDbRowToRecord(row: Record<string, unknown>): AbandonedOrderRecord {
  const phone = String(row.customer_phone ?? "");
  const statusRaw = String(row.status ?? "abandoned");
  let status: AbandonedOrderStatus = "abandoned";
  if (statusRaw === "recovered" || statusRaw === "dismissed") {
    status = statusRaw;
  }

  return {
    id: String(row.id),
    storeId: String(row.store_id ?? defaultStoreId()),
    draftKey: String(row.draft_key ?? ""),
    customerName: String(row.customer_name ?? ""),
    customerPhone: phone,
    customerPhoneMasked: maskPhoneForPrivacy(phone),
    wilayaCode: Number(row.wilaya_code ?? 16),
    wilayaName: String(row.wilaya_name ?? ""),
    communeName: String(row.commune_name ?? ""),
    packId: String(row.pack_id ?? ""),
    productName: String(row.product_name ?? ""),
    variantLabel: String(row.variant_label ?? ""),
    estimatedTotalDzd: Number(row.estimated_total_dzd ?? 0),
    status,
    recoveredOrderId: row.recovered_order_id ? String(row.recovered_order_id) : null,
    sourceUrl: row.source_url ? String(row.source_url) : null,
    utmCampaign: row.utm_campaign ? String(row.utm_campaign) : null,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

function saveToMemoryStore(record: AbandonedOrderRecord, now: string): AbandonedOrderRecord {
  const store = getMemoryStore();
  const mapKey = `${record.storeId}:${record.draftKey}`;
  const existing = store.get(mapKey);
  if (existing?.status === "recovered") {
    return existing;
  }
  const merged: AbandonedOrderRecord = {
    ...record,
    id: existing?.id ?? record.id,
    createdAt: existing?.createdAt ?? now,
  };
  store.set(mapKey, merged);
  return merged;
}

export async function recordAbandonedDraft(input: RecordAbandonedDraftInput): Promise<AbandonedOrderRecord | null> {
  const cleanPhone = normalizeCapturedPhone(input.customerPhone);
  const cleanDraftKey = input.draftKey.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120);
  if (!cleanPhone || cleanDraftKey.length < 8) {
    return null;
  }

  const storeId = cleanText(input.storeId ?? defaultStoreId(), 64) || defaultStoreId();
  const now = new Date().toISOString();
  const wilayaCode = Math.max(1, Math.min(69, Math.round(Number(input.wilayaCode ?? 16) || 16)));
  const estimatedTotalDzd = Math.max(0, Math.min(10_000_000, Math.round(Number(input.estimatedTotalDzd ?? 0) || 0)));

  const record: AbandonedOrderRecord = {
    id: `abd_${crypto.randomBytes(8).toString("hex")}`,
    storeId,
    draftKey: cleanDraftKey,
    customerName: cleanText(input.customerName, 120),
    customerPhone: cleanPhone,
    customerPhoneMasked: maskPhoneForPrivacy(cleanPhone),
    wilayaCode,
    wilayaName: cleanText(input.wilayaName, 80),
    communeName: cleanText(input.communeName, 80),
    packId: cleanText(input.packId, 80),
    productName: cleanText(input.productName, 200),
    variantLabel: cleanText(input.variantLabel, 160),
    estimatedTotalDzd,
    status: "abandoned",
    recoveredOrderId: null,
    sourceUrl: input.sourceUrl ? cleanText(input.sourceUrl, 512) : null,
    utmCampaign: input.utmCampaign ? cleanText(input.utmCampaign, 255) : null,
    createdAt: now,
    updatedAt: now,
  };

  if (!isDbReady()) {
    return saveToMemoryStore(record, now);
  }

  try {
    const db = getDatabaseClient();
    const { data: existingRow, error: readErr } = await db
      .from("abandoned_orders")
      .select("*")
      .eq("store_id", storeId)
      .eq("draft_key", cleanDraftKey)
      .limit(1)
      .maybeSingle();

    if (readErr) throw readErr;

    if (existingRow) {
      const existing = mapDbRowToRecord(existingRow as Record<string, unknown>);
      if (existing.status === "recovered") {
        return existing;
      }
      const { error: updErr } = await db
        .from("abandoned_orders")
        .update({
          customer_name: record.customerName,
          customer_phone: record.customerPhone,
          wilaya_code: record.wilayaCode,
          wilaya_name: record.wilayaName,
          commune_name: record.communeName,
          pack_id: record.packId,
          product_name: record.productName,
          variant_label: record.variantLabel,
          estimated_total_dzd: record.estimatedTotalDzd,
          status: "abandoned",
          updated_at: now,
        })
        .eq("id", existing.id)
        .eq("store_id", storeId);

      if (updErr) throw updErr;
      return { ...record, id: existing.id, createdAt: existing.createdAt };
    }

    const { error: insErr } = await db.from("abandoned_orders").insert({
      id: record.id,
      store_id: record.storeId,
      draft_key: record.draftKey,
      customer_name: record.customerName,
      customer_phone: record.customerPhone,
      wilaya_code: record.wilayaCode,
      wilaya_name: record.wilayaName,
      commune_name: record.communeName,
      pack_id: record.packId,
      product_name: record.productName,
      variant_label: record.variantLabel,
      estimated_total_dzd: record.estimatedTotalDzd,
      status: "abandoned",
      recovered_order_id: null,
      source_url: record.sourceUrl,
      utm_campaign: record.utmCampaign,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });

    if (insErr) throw insErr;
    return record;
  } catch (err) {
    if (isDevDbConnectionFailure(err)) {
      g.__orvaAbandonedDbDisabled = true;
      return saveToMemoryStore(record, now);
    }
    throw err instanceof Error ? err : new Error(String((err as { message?: string })?.message ?? err));
  }
}

export async function markAbandonedConverted(params: {
  phone: string;
  idempotencyKey?: string;
  orderId: string;
  storeId?: string;
}): Promise<number> {
  const storeId = cleanText(params.storeId ?? defaultStoreId(), 64) || defaultStoreId();
  const cleanPhone = params.phone.replace(/[^\d]/g, "");
  const cleanKey = (params.idempotencyKey ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120);
  const now = new Date().toISOString();

  let updatedCount = 0;
  const store = getMemoryStore();
  for (const [k, row] of store.entries()) {
    if (row.storeId !== storeId || row.status !== "abandoned") continue;
    if ((cleanKey && row.draftKey === cleanKey) || (cleanPhone && row.customerPhone === cleanPhone)) {
      store.set(k, {
        ...row,
        status: "recovered",
        recoveredOrderId: params.orderId,
        updatedAt: now,
      });
      updatedCount += 1;
    }
  }

  if (isDbReady() && (cleanKey || cleanPhone)) {
    try {
      const orClauses: string[] = [];
      if (cleanKey) orClauses.push(`draft_key.eq.${cleanKey}`);
      if (cleanPhone) orClauses.push(`customer_phone.eq.${cleanPhone}`);

      const db = getDatabaseClient();
      const { data, error } = await db
        .from("abandoned_orders")
        .update({
          status: "recovered",
          recovered_order_id: params.orderId,
          updated_at: now,
        })
        .eq("store_id", storeId)
        .eq("status", "abandoned")
        .or(orClauses.join(","))
        .select("id");

      if (error) throw error;
      const affected = Array.isArray(data) ? data.length : 0;
      updatedCount = Math.max(updatedCount, affected);
    } catch (err) {
      if (isDevDbConnectionFailure(err)) {
        g.__orvaAbandonedDbDisabled = true;
      } else {
        throw err instanceof Error ? err : new Error(String((err as { message?: string })?.message ?? err));
      }
    }
  }

  return updatedCount;
}

export async function listAbandonedOrders(
  opts: { storeId?: string; status?: AbandonedOrderStatus | "all"; maskPhones?: boolean; limit?: number } = {},
): Promise<AbandonedOrderRecord[]> {
  const storeId = cleanText(opts.storeId ?? defaultStoreId(), 64) || defaultStoreId();
  const statusFilter = opts.status ?? "all";
  const maskPhones = opts.maskPhones === true;
  const limit = Math.max(1, Math.min(200, Math.round(opts.limit ?? 80)));

  const sanitizeOut = (rec: AbandonedOrderRecord): AbandonedOrderRecord => ({
    ...rec,
    customerPhone: maskPhones ? rec.customerPhoneMasked : rec.customerPhone,
  });

  const listFromMemory = (): AbandonedOrderRecord[] => {
    const rows = Array.from(getMemoryStore().values())
      .filter((r) => r.storeId === storeId && (statusFilter === "all" || r.status === statusFilter))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit);
    return rows.map(sanitizeOut);
  };

  if (!isDbReady()) {
    return listFromMemory();
  }

  try {
    const db = getDatabaseClient();
    let query = db.from("abandoned_orders").select("*").eq("store_id", storeId);
    if (statusFilter !== "all") {
      query = query.eq("status", statusFilter);
    }
    const { data, error } = await query.order("updated_at", { ascending: false }).limit(limit);
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map((row) => sanitizeOut(mapDbRowToRecord(row)));
  } catch (err) {
    if (isDevDbConnectionFailure(err)) {
      g.__orvaAbandonedDbDisabled = true;
      return listFromMemory();
    }
    throw err instanceof Error ? err : new Error(String((err as { message?: string })?.message ?? err));
  }
}

export async function updateAbandonedOrderStatus(params: {
  id: string;
  status: AbandonedOrderStatus;
  recoveredOrderId?: string | null;
  storeId?: string;
}): Promise<AbandonedOrderRecord | null> {
  const storeId = cleanText(params.storeId ?? defaultStoreId(), 64) || defaultStoreId();
  const now = new Date().toISOString();

  let memoryUpdated: AbandonedOrderRecord | null = null;
  const store = getMemoryStore();
  for (const [k, row] of store.entries()) {
    if (row.storeId === storeId && row.id === params.id) {
      memoryUpdated = {
        ...row,
        status: params.status,
        recoveredOrderId: params.recoveredOrderId ?? row.recoveredOrderId,
        updatedAt: now,
      };
      store.set(k, memoryUpdated);
      if (!isDbReady()) {
        return memoryUpdated;
      }
      break;
    }
  }

  if (!isDbReady()) return null;

  try {
    const db = getDatabaseClient();
    const patch: Record<string, unknown> = {
      status: params.status,
      updated_at: now,
    };
    if (params.recoveredOrderId !== undefined && params.recoveredOrderId !== null) {
      patch.recovered_order_id = params.recoveredOrderId;
    }

    const { data, error } = await db
      .from("abandoned_orders")
      .update(patch)
      .eq("id", params.id)
      .eq("store_id", storeId)
      .select("*")
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data ? mapDbRowToRecord(data as Record<string, unknown>) : memoryUpdated;
  } catch (err) {
    if (isDevDbConnectionFailure(err)) {
      g.__orvaAbandonedDbDisabled = true;
      return memoryUpdated;
    }
    throw err instanceof Error ? err : new Error(String((err as { message?: string })?.message ?? err));
  }
}

export async function getAbandonedOrderById(params: {
  id: string;
  storeId?: string;
}): Promise<AbandonedOrderRecord | null> {
  const storeId = cleanText(params.storeId ?? defaultStoreId(), 64) || defaultStoreId();
  for (const row of getMemoryStore().values()) {
    if (row.storeId === storeId && row.id === params.id) {
      return row;
    }
  }
  if (!isDbReady()) return null;

  try {
    const db = getDatabaseClient();
    const { data, error } = await db
      .from("abandoned_orders")
      .select("*")
      .eq("id", params.id)
      .eq("store_id", storeId)
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data ? mapDbRowToRecord(data as Record<string, unknown>) : null;
  } catch (err) {
    if (isDevDbConnectionFailure(err)) {
      g.__orvaAbandonedDbDisabled = true;
      return null;
    }
    throw err instanceof Error ? err : new Error(String((err as { message?: string })?.message ?? err));
  }
}
