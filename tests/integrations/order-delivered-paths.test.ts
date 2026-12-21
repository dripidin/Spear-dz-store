import { computeCampaignProfitability } from "../../src/lib/analytics/campaign-profitability";
import { __testResetDatabaseInstance, __testSetDatabaseClient } from "../../src/lib/db";
import { encryptMetaToken, META_CAPI_CUTOVER_ISO } from "../../src/lib/integrations/meta/capi-service";
import { notifyOrderLifecycleStatusChange } from "../../src/lib/integrations/order-lifecycle-signals";
import { persistAuthoritativeOrderPatch } from "../../src/lib/reconciliation/reconciliation-engine";
import assert from "node:assert/strict";
import crypto from "node:crypto";

interface MockOrderRow extends Record<string, unknown> {
  id: string;
  order_id: string;
  order_number: string;
  status: string;
  created_at: string;
  delivery_verified_at?: string | null;
}

interface MockDbState {
  siteSettingsRow: Record<string, unknown>;
  orders: Record<string, MockOrderRow>;
  outboxRows: Array<Record<string, unknown>>;
  graphCalls: Array<{ url: string; body: Record<string, unknown> }>;
}

function createMockDb(state: MockDbState) {
  function builder(table: string) {
    let op: "select" | "insert" | "update" = "select";
    let payload: Record<string, unknown> | null = null;
    const eqFilters: Array<[string, unknown]> = [];
    const orPairs: Array<[string, string | number | null | undefined]> = [];

    const matchesRow = (row: Record<string, unknown>) => {
      const matchedOr =
        orPairs.length > 0 && orPairs.some(([col, val]) => val != null && String(row[col] ?? "") === String(val));
      const matchedEq = eqFilters.length > 0 && eqFilters.every(([col, val]) => String(row[col] ?? "") === String(val));
      if (orPairs.length > 0 && eqFilters.length > 0) return matchedOr && matchedEq;
      if (orPairs.length > 0) return matchedOr;
      if (eqFilters.length > 0) return matchedEq;
      return true;
    };

    const execute = async () => {
      if (table === "site_settings") {
        return { data: state.siteSettingsRow, error: null };
      }

      if (table === "orders") {
        const matched = Object.values(state.orders).filter((r) => matchesRow(r));
        if (op === "update" && payload) {
          for (const row of matched) {
            Object.assign(row, payload);
          }
          return { data: matched, error: null };
        }
        return { data: matched[0] ?? null, error: null };
      }

      if (table === "meta_conversion_events") {
        if (op === "insert" && payload) {
          const dup = state.outboxRows.some(
            (r) => r.event_name === payload?.event_name && r.event_id === payload?.event_id,
          );
          if (dup) {
            return { data: null, error: { code: "23505", message: "duplicate key uq_meta_conversion_events_dedup" } };
          }
          const created = { id: crypto.randomUUID(), ...payload };
          state.outboxRows.push(created);
          return { data: created, error: null };
        }
        if (op === "update" && payload) {
          const idEq = eqFilters.find(([c]) => c === "id")?.[1];
          const found = state.outboxRows.find((r) => r.id === idEq);
          if (!found) return { data: null, error: null };
          Object.assign(found, payload);
          return { data: found, error: null };
        }
        return { data: state.outboxRows, error: null };
      }

      return { data: null, error: null };
    };

    const b: Record<string, unknown> = {
      select: () => b,
      insert: (data: Record<string, unknown>) => {
        op = "insert";
        payload = data;
        return b;
      },
      update: (data: Record<string, unknown>) => {
        op = "update";
        payload = data;
        return b;
      },
      eq: (col: string, val: unknown) => {
        eqFilters.push([col, val]);
        return b;
      },
      in: () => b,
      lt: () => b,
      lte: () => b,
      gte: () => b,
      orEquals: (pairs: Array<[string, string | number | null | undefined]>) => {
        orPairs.push(...pairs);
        return b;
      },
      or: (expr: string) => {
        for (const part of expr.split(",")) {
          const m = part.trim().match(/^([a-zA-Z0-9_]+)\.eq\.(.+)$/);
          if (m) orPairs.push([m[1], m[2]]);
        }
        return b;
      },
      limit: () => b,
      order: () => b,
      single: () => execute(),
      maybeSingle: () => execute(),
      // biome-ignore lint/suspicious/noThenProperty: test mock Supabase query builder
      then: (resolve: (v: unknown) => unknown, reject?: (r: unknown) => unknown) => execute().then(resolve, reject),
    };
    return b;
  }

  return { from: (table: string) => builder(table) } as unknown as Parameters<typeof __testSetDatabaseClient>[0];
}

async function runTests() {
  const prevFetch = globalThis.fetch;
  const prevEnv = {
    META_PIXEL_ID: process.env.META_PIXEL_ID,
    META_CAPI_TOKEN: process.env.META_CAPI_TOKEN,
    META_TOKEN_ENCRYPTION_KEY: process.env.META_TOKEN_ENCRYPTION_KEY,
    TIKTOK_EVENTS_API_TOKEN: process.env.TIKTOK_EVENTS_API_TOKEN,
  };

  let passed = 0;
  function verify(cond: boolean, label: string) {
    assert.ok(cond, label);
    passed += 1;
    console.log(`  [PASS] ${String(passed).padStart(2, "0")}: ${label}`);
  }

  try {
    const testKey = crypto.randomBytes(32).toString("hex");
    const testPixelId = "1865890014396791";
    const testToken = "EAA_TEST_SYNTHETIC_PATHS_TOKEN_1234567890";
    process.env.META_TOKEN_ENCRYPTION_KEY = testKey;
    process.env.META_PIXEL_ID = testPixelId;
    process.env.META_CAPI_TOKEN = testToken;
    delete process.env.TIKTOK_EVENTS_API_TOKEN;

    const encryptedToken = encryptMetaToken(testToken);
    const postCutoverIso = new Date(
      Math.max(Date.parse(META_CAPI_CUTOVER_ISO) + 120_000, Date.now() - 30 * 60 * 1000),
    ).toISOString();
    const preCutoverIso = "2026-12-20T13:29:59.000Z";

    const state: MockDbState = {
      siteSettingsRow: {
        id: 1,
        meta_pixel_id: testPixelId,
        meta_capi_token_encrypted: encryptedToken,
        meta_usd_to_dzd_rate: 280,
        integrations: {
          meta: {
            pixel_id: testPixelId,
            enabled: true,
            capi_enabled: true,
            order_delivered_enabled: true,
            usd_to_dzd_rate: 280,
          },
        },
      },
      orders: {},
      outboxRows: [],
      graphCalls: [],
    };

    const seedOrder = (orderId: string, createdAt: string): MockOrderRow => {
      const row: MockOrderRow = {
        id: crypto.randomUUID(),
        order_id: orderId,
        order_number: orderId,
        status: "SHIPPED",
        payment_status: "UNPAID",
        created_at: createdAt,
        delivery_verified_at: null,
        customer_phone: "0550112233",
        customer_name: "Buyer",
        subtotal: 2800,
        total: 3300,
        pack_id: "pack_hightech_5in1",
        client_user_agent: "Mozilla/5.0 TestAgent",
        client_ip: "41.100.1.1",
      };
      state.orders[orderId] = row;
      return row;
    };

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      state.graphCalls.push({ url: String(input), body });
      return new Response(JSON.stringify({ events_received: 1, fbtrace_id: "trace_path_ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    __testSetDatabaseClient(createMockDb(state));

    // ── Path 1: courier_sync (notifyOrderLifecycleStatusChange without explicit occurredAt) ─
    seedOrder("ORD-PATH-COURIER-POST", postCutoverIso);
    seedOrder("ORD-PATH-COURIER-PRE", preCutoverIso);
    const beforeCourier = state.graphCalls.length;
    await notifyOrderLifecycleStatusChange({
      orderId: "ORD-PATH-COURIER-POST",
      previousStatus: "SHIPPED",
      nextStatus: "DELIVERED",
      statusSource: "courier_api",
    });
    await notifyOrderLifecycleStatusChange({
      orderId: "ORD-PATH-COURIER-PRE",
      previousStatus: "SHIPPED",
      nextStatus: "DELIVERED",
      statusSource: "courier_api",
    });
    verify(
      Boolean(state.orders["ORD-PATH-COURIER-POST"].delivery_verified_at) &&
        state.graphCalls.length - beforeCourier === 1 &&
        state.outboxRows.some((r) => r.event_id === "delivered:ORD-PATH-COURIER-POST") &&
        !state.outboxRows.some((r) => r.event_id === "delivered:ORD-PATH-COURIER-PRE"),
      "Courier sync path stamps delivery_verified_at and fires 1 OrderDelivered for post-cutover, 0 for pre-cutover",
    );

    // ── Path 2: webhook via persistAuthoritativeOrderPatch(statusSource: "webhook") ─
    seedOrder("ORD-PATH-WEBHOOK-POST", postCutoverIso);
    seedOrder("ORD-PATH-WEBHOOK-PRE", preCutoverIso);
    const beforeWebhook = state.graphCalls.length;
    await persistAuthoritativeOrderPatch({
      orderId: "ORD-PATH-WEBHOOK-POST",
      courierId: "redex",
      statusSource: "webhook",
      patch: { storeStatus: "delivered" },
    });
    await persistAuthoritativeOrderPatch({
      orderId: "ORD-PATH-WEBHOOK-PRE",
      courierId: "redex",
      statusSource: "webhook",
      patch: { storeStatus: "delivered" },
    });
    verify(
      Boolean(state.orders["ORD-PATH-WEBHOOK-POST"].delivery_verified_at) &&
        state.graphCalls.length - beforeWebhook === 1 &&
        state.outboxRows.some((r) => r.event_id === "delivered:ORD-PATH-WEBHOOK-POST") &&
        !state.outboxRows.some((r) => r.event_id === "delivered:ORD-PATH-WEBHOOK-PRE"),
      "Webhook path (persistAuthoritativeOrderPatch) stamps delivery_verified_at and fires 1 OrderDelivered for post-cutover, 0 for pre-cutover",
    );

    // ── Path 3: reconciliation (courier_excel) ────────────────────────────────
    seedOrder("ORD-PATH-RECON-POST", postCutoverIso);
    seedOrder("ORD-PATH-RECON-PRE", preCutoverIso);
    const beforeRecon = state.graphCalls.length;
    await notifyOrderLifecycleStatusChange({
      orderId: "ORD-PATH-RECON-POST",
      previousStatus: "SHIPPED",
      nextStatus: "DELIVERED",
      statusSource: "courier_excel",
    });
    await notifyOrderLifecycleStatusChange({
      orderId: "ORD-PATH-RECON-PRE",
      previousStatus: "SHIPPED",
      nextStatus: "DELIVERED",
      statusSource: "courier_excel",
    });
    verify(
      Boolean(state.orders["ORD-PATH-RECON-POST"].delivery_verified_at) &&
        state.graphCalls.length - beforeRecon === 1 &&
        state.outboxRows.some((r) => r.event_id === "delivered:ORD-PATH-RECON-POST") &&
        !state.outboxRows.some((r) => r.event_id === "delivered:ORD-PATH-RECON-PRE"),
      "Reconciliation path stamps delivery_verified_at and fires 1 OrderDelivered for post-cutover, 0 for pre-cutover",
    );

    // ── Path 4: admin dashboard (statusSource: "admin") ───────────────────────
    seedOrder("ORD-PATH-ADMIN-POST", postCutoverIso);
    seedOrder("ORD-PATH-ADMIN-PRE", preCutoverIso);
    const beforeAdmin = state.graphCalls.length;
    await notifyOrderLifecycleStatusChange({
      orderId: "ORD-PATH-ADMIN-POST",
      previousStatus: "SHIPPED",
      nextStatus: "DELIVERED",
      statusSource: "admin",
    });
    await notifyOrderLifecycleStatusChange({
      orderId: "ORD-PATH-ADMIN-PRE",
      previousStatus: "SHIPPED",
      nextStatus: "DELIVERED",
      statusSource: "admin",
    });
    verify(
      Boolean(state.orders["ORD-PATH-ADMIN-POST"].delivery_verified_at) &&
        state.graphCalls.length - beforeAdmin === 1 &&
        state.outboxRows.some((r) => r.event_id === "delivered:ORD-PATH-ADMIN-POST") &&
        !state.outboxRows.some((r) => r.event_id === "delivered:ORD-PATH-ADMIN-PRE"),
      "Admin dashboard path stamps delivery_verified_at and fires 1 OrderDelivered for post-cutover, 0 for pre-cutover",
    );

    // ── Path 5: existing delivery_verified_at is preserved (not overwritten) ──
    const originalStamp = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const existingRow = seedOrder("ORD-PATH-PRESERVE", postCutoverIso);
    existingRow.delivery_verified_at = originalStamp;
    await notifyOrderLifecycleStatusChange({
      orderId: "ORD-PATH-PRESERVE",
      previousStatus: "SHIPPED",
      nextStatus: "DELIVERED",
      statusSource: "courier_api",
    });
    verify(
      state.orders["ORD-PATH-PRESERVE"].delivery_verified_at === originalStamp,
      "Existing delivery_verified_at timestamp is preserved and never overwritten",
    );

    // ── Profitability legacy slug removal + confirmedOrders computation ───────
    const profRows = computeCampaignProfitability(
      [
        {
          id: "1",
          orderNumber: "SPDZ-1",
          customerName: "Test",
          customerPhone: "0550112233",
          wilaya: "16 - الجزائر",
          commune: "الوسطى",
          productName: "عرض النخبة 5 في 1",
          status: "confirmed",
          priceDzd: 20400,
          shippingDzd: 500,
          grandTotalDzd: 20900,
          quantity: 1,
          fbCampaignId: "cmp_1",
          attributionSource: "facebook_ads",
          createdAt: postCutoverIso,
        } as unknown as Parameters<typeof computeCampaignProfitability>[0][number],
      ],
      {},
      {},
      [
        {
          id: "uuid-1",
          sku: "SPDZ-P1",
          title: "عرض النخبة 5 في 1",
          subtitle: "",
          description: "",
          images: [],
          sellingPrice: 20400,
          purchaseCost: 10000,
          marketingCostPerOrder: 900,
          stockQuantity: 10,
          lowStockThreshold: 2,
          status: "active",
          slug: "pack_hightech_5in1",
          createdAt: postCutoverIso,
          updatedAt: postCutoverIso,
        },
      ],
    );
    verify(
      profRows.length === 1 &&
        profRows[0].confirmedOrders === 1 &&
        profRows[0].linkedProducts[0]?.productId === "uuid-1",
      "computeCampaignProfitability matches SPEAR DZ slug pack_hightech_5in1 and exposes confirmedOrders=1",
    );

    console.log(`\nPASS: ${passed}/${passed} OrderDelivered per-path & profitability checks succeeded.`);
  } finally {
    __testResetDatabaseInstance();
    globalThis.fetch = prevFetch;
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
