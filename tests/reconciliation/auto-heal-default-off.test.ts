import assert from "node:assert/strict";
import crypto from "node:crypto";
import { NextRequest } from "next/server";
import * as XLSX from "xlsx";

import { POST as webhookPost } from "../../src/app/api/couriers/webhook/route";
import { GET as cronGet, POST as cronPost } from "../../src/app/api/cron/reconcile-couriers/route";
import { POST as reconciliationPost } from "../../src/app/api/reconciliation/route";
import { generateSessionToken, SESSION_COOKIE_NAME } from "../../src/lib/auth/admin-auth";
import { __testResetDatabaseInstance, __testSetDatabaseClient } from "../../src/lib/db";
import { getStoredFallbackOrders, saveAllFallbackOrders } from "../../src/lib/orders-store";
import { acceptChunk, deleteSession, markSessionComplete } from "../../src/lib/uploads/chunk-store";

const TRACKING = "ECTEST20261220001";
const ORDER_ID = "SPDZ-AUTOHEAL-TEST-1";

const DB_ENV_KEYS = [
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_ANON_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "TARGET_SUPABASE_URL",
  "TARGET_SUPABASE_SERVICE_ROLE_KEY",
  "DATABASE_URL",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_CHAT_ID",
  "META_CAPI_TOKEN",
] as const;

function makeOrder(status = "SHIPPED") {
  return {
    id: ORDER_ID,
    orderNumber: ORDER_ID,
    customerName: "Test Client",
    customerPhone: "0550000001",
    customerPhone2: null,
    wilayaCode: 16,
    wilayaName: "16 - Alger",
    communeName: "Alger Centre",
    deliveryType: "DOMICILE",
    deliveryAddress: "Centre",
    packId: "PACK1",
    productName: "Test Pack",
    productPrice: 5000,
    shippingFee: 500,
    totalPayable: 5500,
    quantity: 1,
    status,
    originHub: "ALGIERS_16",
    createdAt: "2026-12-10T10:00:00.000Z",
    in_redex: true,
    redex_tracking_code: TRACKING,
    redexTrackingId: TRACKING,
    courier_id: "redex",
  } as any;
}

function makeExcelBuffer(): Buffer {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet([
    {
      tracking: TRACKING,
      reference: ORDER_ID,
      client: "Test Client",
      telephone: "0550000001",
      wilaya: "16 - Alger",
      commune: "Alger Centre",
      montant: 5500,
      status: "livre",
    },
  ]);
  XLSX.utils.book_append_sheet(wb, ws, "Orders");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

function mockEcoTrackFetch(): typeof globalThis.fetch {
  return async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("get/orders") || url.includes("get/bulk")) {
      return new Response(
        JSON.stringify({
          data: [
            {
              tracking: TRACKING,
              reference: ORDER_ID,
              client: "Test Client",
              phone: "0550000001",
              wilaya_id: 16,
              commune: "Alger Centre",
              montant: 5500,
              tarif_prestation: 500,
              status: "livre",
            },
          ],
          last_page: 1,
          current_page: 1,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    return new Response(JSON.stringify({ ok: false }), { status: 404 });
  };
}

function makeMockDb(counters: { orderUpdates: number }) {
  function builder(table: string, isMutation = false) {
    const res = { data: [] as any[], error: null };
    const singleRes = { data: null as any, error: null };
    const b: any = {
      select: () => b,
      eq: () => b,
      neq: () => b,
      in: () => b,
      or: () => b,
      orEquals: () => b,
      gte: () => b,
      lte: () => b,
      lt: () => b,
      gt: () => b,
      is: () => b,
      order: () => b,
      limit: () => b,
      range: () => b,
      update: () => {
        if (table === "orders") counters.orderUpdates += 1;
        return builder(table, true);
      },
      insert: () => {
        if (table === "orders") counters.orderUpdates += 1;
        return builder(table, true);
      },
      upsert: () => {
        if (table === "orders") counters.orderUpdates += 1;
        return builder(table, true);
      },
      delete: () => {
        if (table === "orders") counters.orderUpdates += 1;
        return builder(table, true);
      },
      maybeSingle: async () => singleRes,
      single: async () => singleRes,
      // biome-ignore lint/suspicious/noThenProperty: test mock Supabase query builder
      then: (resolve: (value: unknown) => unknown, reject?: (err: unknown) => unknown) =>
        Promise.resolve(isMutation ? { data: null, error: null } : res).then(resolve, reject),
    };
    return b;
  }
  return { from: (table: string) => builder(table) } as any;
}

function orderStatus(): string {
  const found = getStoredFallbackOrders().find((o) => o.id === ORDER_ID || o.orderNumber === ORDER_ID);
  assert.ok(found, "Seeded fallback order must exist");
  return String(found.status);
}

async function runTests() {
  const prevStored = structuredClone(getStoredFallbackOrders());
  const prevEnv: Record<string, string | undefined> = {};
  for (const k of [
    ...DB_ENV_KEYS,
    "ADMIN_JWT_SECRET",
    "ADMIN_SESSION_SECRET",
    "CRON_SECRET",
    "COURIER_WEBHOOK_SECRET",
    "REDEX_API_TOKEN",
  ]) {
    prevEnv[k] = process.env[k];
  }
  const originalFetch = globalThis.fetch;
  let passed = 0;
  let stagedUploadId: string | null = null;

  function verify(cond: boolean, label: string) {
    assert.ok(cond, label);
    passed += 1;
    console.log(`  [PASS] ${String(passed).padStart(2, "0")}: ${label}`);
  }

  try {
    // Fully offline: zero DB access, zero Telegram/Meta calls
    for (const k of DB_ENV_KEYS) delete process.env[k];
    process.env.ADMIN_JWT_SECRET = "test-admin-jwt-secret-0123456789abcdef0123456789abcdef";
    process.env.CRON_SECRET = "test-cron-secret-0123456789abcdef0123456789abcdef";
    process.env.COURIER_WEBHOOK_SECRET = "test-webhook-secret-0123456789abcdef0123456789";
    process.env.REDEX_API_TOKEN = "test-redex-token-offline";
    globalThis.fetch = mockEcoTrackFetch();

    const counters = { orderUpdates: 0 };
    __testSetDatabaseClient(makeMockDb(counters));
    const adminCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(generateSessionToken())}`;
    const excelBuf = makeExcelBuffer();

    // 1A. POST /api/reconciliation (multipart Excel upload) — default OFF
    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const fdOff = new FormData();
    fdOff.append("files", new File([new Uint8Array(excelBuf)], "orders.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const reqExcelOff = new NextRequest("http://localhost:3000/api/reconciliation", {
      method: "POST",
      headers: { cookie: adminCookie, origin: "http://localhost:3000", host: "localhost:3000" },
      body: fdOff,
    });
    const resExcelOff = await reconciliationPost(reqExcelOff);
    const jsonExcelOff = await resExcelOff.json();
    verify(resExcelOff.status === 200 && jsonExcelOff.success === true, "Excel multipart upload returns 200");
    verify(
      jsonExcelOff.healedCount === 0 && jsonExcelOff.statusHealedCount === 0 && orderStatus() === "SHIPPED",
      "Excel multipart upload defaults autoHeal to false (no status mutation)",
    );

    // 1B. POST /api/reconciliation (multipart Excel upload) — explicit opt-in ON
    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const fdOn = new FormData();
    fdOn.append("autoHeal", "true");
    fdOn.append("files", new File([new Uint8Array(excelBuf)], "orders.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const reqExcelOn = new NextRequest("http://localhost:3000/api/reconciliation", {
      method: "POST",
      headers: { cookie: adminCookie, origin: "http://localhost:3000", host: "localhost:3000" },
      body: fdOn,
    });
    const resExcelOn = await reconciliationPost(reqExcelOn);
    const jsonExcelOn = await resExcelOn.json();
    verify(
      resExcelOn.status === 200 && jsonExcelOn.statusHealedCount === 1 && orderStatus() === "DELIVERED",
      "Excel multipart upload still auto-heals when autoHeal='true' is explicitly sent",
    );

    // 1C. POST /api/reconciliation (excel_staged) — default OFF, then explicit ON
    stagedUploadId = crypto.randomUUID();
    await acceptChunk({
      uploadId: stagedUploadId,
      start: 0,
      totalBytes: excelBuf.length,
      bytes: excelBuf,
      fileName: "orders.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      target: "blob",
      folder: "products",
      maxBytes: 10 * 1024 * 1024,
    });
    await markSessionComplete(stagedUploadId, null, "local");

    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const reqStagedOff = new NextRequest("http://localhost:3000/api/reconciliation", {
      method: "POST",
      headers: {
        cookie: adminCookie,
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        mode: "excel_staged",
        files: [{ uploadId: stagedUploadId, courierId: "redex", courierName: "Redex", fileName: "orders.xlsx" }],
      }),
    });
    const resStagedOff = await reconciliationPost(reqStagedOff);
    const jsonStagedOff = await resStagedOff.json();
    verify(
      resStagedOff.status === 200 &&
        jsonStagedOff.healedCount === 0 &&
        jsonStagedOff.statusHealedCount === 0 &&
        orderStatus() === "SHIPPED",
      "excel_staged defaults autoHeal to false (no status mutation)",
    );

    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const reqStagedOn = new NextRequest("http://localhost:3000/api/reconciliation", {
      method: "POST",
      headers: {
        cookie: adminCookie,
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        mode: "excel_staged",
        autoHeal: true,
        files: [{ uploadId: stagedUploadId, courierId: "redex", courierName: "Redex", fileName: "orders.xlsx" }],
      }),
    });
    const resStagedOn = await reconciliationPost(reqStagedOn);
    const jsonStagedOn = await resStagedOn.json();
    verify(
      resStagedOn.status === 200 && jsonStagedOn.statusHealedCount === 1 && orderStatus() === "DELIVERED",
      "excel_staged still auto-heals when autoHeal=true is explicitly sent",
    );

    // 1D. POST /api/reconciliation (live API pull) — default OFF, then explicit ON
    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const reqApiOff = new NextRequest("http://localhost:3000/api/reconciliation", {
      method: "POST",
      headers: {
        cookie: adminCookie,
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ courierId: "redex" }),
    });
    const resApiOff = await reconciliationPost(reqApiOff);
    const jsonApiOff = await resApiOff.json();
    verify(
      resApiOff.status === 200 &&
        jsonApiOff.healedCount === 0 &&
        jsonApiOff.statusHealedCount === 0 &&
        orderStatus() === "SHIPPED",
      "Live API pull defaults autoHeal to false (no status mutation)",
    );

    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const reqApiOn = new NextRequest("http://localhost:3000/api/reconciliation", {
      method: "POST",
      headers: {
        cookie: adminCookie,
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ courierId: "redex", autoHeal: true }),
    });
    const resApiOn = await reconciliationPost(reqApiOn);
    const jsonApiOn = await resApiOn.json();
    verify(
      resApiOn.status === 200 && jsonApiOn.statusHealedCount === 1 && orderStatus() === "DELIVERED",
      "Live API pull still auto-heals when autoHeal=true is explicitly sent",
    );

    // 2. GET / POST /api/cron/reconcile-couriers — default OFF, then explicit ON
    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const reqCronGetOff = new NextRequest("http://localhost:3000/api/cron/reconcile-couriers", {
      method: "GET",
      headers: { "x-cron-secret": process.env.CRON_SECRET! },
    });
    const resCronGetOff = await cronGet(reqCronGetOff);
    const jsonCronGetOff = await resCronGetOff.json();
    verify(
      resCronGetOff.status === 200 &&
        jsonCronGetOff.healedCount === 0 &&
        jsonCronGetOff.statusHealedCount === 0 &&
        orderStatus() === "SHIPPED",
      "Cron GET defaults autoHeal to false (no status mutation)",
    );

    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const reqCronPostOff = new NextRequest("http://localhost:3000/api/cron/reconcile-couriers", {
      method: "POST",
      headers: { "x-cron-secret": process.env.CRON_SECRET!, "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    const resCronPostOff = await cronPost(reqCronPostOff);
    const jsonCronPostOff = await resCronPostOff.json();
    verify(
      resCronPostOff.status === 200 &&
        jsonCronPostOff.healedCount === 0 &&
        jsonCronPostOff.statusHealedCount === 0 &&
        orderStatus() === "SHIPPED",
      "Cron POST defaults autoHeal to false (no status mutation)",
    );

    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const reqCronPostOn = new NextRequest("http://localhost:3000/api/cron/reconcile-couriers", {
      method: "POST",
      headers: { "x-cron-secret": process.env.CRON_SECRET!, "content-type": "application/json" },
      body: JSON.stringify({ autoHeal: true }),
    });
    const resCronPostOn = await cronPost(reqCronPostOn);
    const jsonCronPostOn = await resCronPostOn.json();
    verify(
      resCronPostOn.status === 200 && jsonCronPostOn.statusHealedCount === 1 && orderStatus() === "DELIVERED",
      "Cron POST still auto-heals when autoHeal=true is explicitly sent",
    );

    // 3. POST /api/couriers/webhook — default OFF, then explicit ON
    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const reqWebhookOff = new NextRequest("http://localhost:3000/api/couriers/webhook", {
      method: "POST",
      headers: {
        "x-webhook-secret": process.env.COURIER_WEBHOOK_SECRET!,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        tracking: TRACKING,
        reference: ORDER_ID,
        status: "livre",
        montant: 5500,
      }),
    });
    const resWebhookOff = await webhookPost(reqWebhookOff);
    const jsonWebhookOff = await resWebhookOff.json();
    verify(
      resWebhookOff.status === 200 &&
        jsonWebhookOff.matchedCount === 1 &&
        jsonWebhookOff.results[0].autoHealApplied === false &&
        jsonWebhookOff.results[0].autoHealedCodDzd === undefined &&
        orderStatus() === "SHIPPED",
      "Courier webhook defaults autoHeal to false (no status mutation)",
    );

    saveAllFallbackOrders([makeOrder("SHIPPED")]);
    const reqWebhookOn = new NextRequest("http://localhost:3000/api/couriers/webhook", {
      method: "POST",
      headers: {
        "x-webhook-secret": process.env.COURIER_WEBHOOK_SECRET!,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        autoHeal: true,
        tracking: TRACKING,
        reference: ORDER_ID,
        status: "livre",
        montant: 5500,
      }),
    });
    const resWebhookOn = await webhookPost(reqWebhookOn);
    const jsonWebhookOn = await resWebhookOn.json();
    verify(
      resWebhookOn.status === 200 &&
        jsonWebhookOn.matchedCount === 1 &&
        jsonWebhookOn.results[0].autoHealApplied === true &&
        orderStatus() === "DELIVERED",
      "Courier webhook still auto-heals when autoHeal=true is explicitly sent",
    );

    console.log(`\nPASS: ${passed}/${passed} auto-heal default-off checks succeeded.`);
  } finally {
    __testResetDatabaseInstance();
    if (stagedUploadId) await deleteSession(stagedUploadId).catch(() => {});
    saveAllFallbackOrders(prevStored);
    globalThis.fetch = originalFetch;
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

runTests().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
