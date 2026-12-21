import assert from "node:assert/strict";
import crypto from "node:crypto";

import { __testResetDatabaseInstance, __testSetDatabaseClient } from "../../src/lib/db";
import {
  encryptMetaToken,
  getServerMetaConfig,
  META_CAPI_CUTOVER_ISO,
  onOrderDeliveredMetaCapi,
  onOrderStatusChangedMetaCapi,
  resolvePurchaseEventTimeSeconds,
} from "../../src/lib/integrations/meta/capi-service";
import { notifyOrderLifecycleStatusChange } from "../../src/lib/integrations/order-lifecycle-signals";
import { fallbackSettingsStore } from "../../src/lib/settings/settings-store";

interface MockState {
  siteSettingsRow: Record<string, unknown> | null;
  orders: Record<string, Record<string, unknown>>;
  outboxRows: Array<Record<string, unknown>>;
  graphCalls: Array<{ url: string; body: Record<string, unknown> }>;
}

function createMockDb(state: MockState) {
  function builder(table: string) {
    let op: "select" | "insert" | "update" = "select";
    let payload: Record<string, unknown> | null = null;
    const eqFilters: Array<[string, unknown]> = [];
    const orPairs: Array<[string, string | number | null | undefined]> = [];

    const execute = async () => {
      if (table === "site_settings") {
        return { data: state.siteSettingsRow, error: null };
      }

      if (table === "orders") {
        if (op === "update") {
          return { data: null, error: null };
        }
        for (const row of Object.values(state.orders)) {
          const matchedOr =
            orPairs.length > 0 &&
            orPairs.some(([col, val]) => val != null && String(row[col] ?? "") === String(val));
          const matchedEq =
            eqFilters.length > 0 &&
            eqFilters.every(([col, val]) => String(row[col] ?? "") === String(val));
          if (matchedOr || matchedEq) {
            return { data: row, error: null };
          }
        }
        return { data: null, error: null };
      }

      if (table === "meta_conversion_events") {
        if (op === "insert" && payload) {
          const dup = state.outboxRows.some(
            (r) => r.event_name === payload!.event_name && r.event_id === payload!.event_id,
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

    const b: any = {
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

  return { from: (table: string) => builder(table) } as any;
}

function makeMockFetch(state: MockState): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    state.graphCalls.push({ url: String(input), body });
    return new Response(JSON.stringify({ events_received: 1, fbtrace_id: "trace_test_ok" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
}

async function runTests() {
  const prevEnv = {
    META_PIXEL_ID: process.env.META_PIXEL_ID,
    NEXT_PUBLIC_META_PIXEL_ID: process.env.NEXT_PUBLIC_META_PIXEL_ID,
    META_CAPI_TOKEN: process.env.META_CAPI_TOKEN,
    META_TOKEN_ENCRYPTION_KEY: process.env.META_TOKEN_ENCRYPTION_KEY,
    TIKTOK_EVENTS_API_TOKEN: process.env.TIKTOK_EVENTS_API_TOKEN,
  };
  const prevFallbackEnabled = fallbackSettingsStore.metaPixel.enabled;
  const prevFallbackCapiEnabled = fallbackSettingsStore.metaPixel.capiEnabled;

  const testKey = crypto.randomBytes(32).toString("hex");
  const testPixelId = "123456789012345";
  const testToken = "EAA_TEST_SYNTHETIC_CAPI_TOKEN_NOT_REAL_123456";
  let passed = 0;

  function verify(cond: boolean, label: string) {
    assert.ok(cond, label);
    passed += 1;
    console.log(`  [PASS] ${String(passed).padStart(2, "0")}: ${label}`);
  }

  try {
    process.env.META_TOKEN_ENCRYPTION_KEY = testKey;
    process.env.META_PIXEL_ID = testPixelId;
    process.env.NEXT_PUBLIC_META_PIXEL_ID = testPixelId;
    process.env.META_CAPI_TOKEN = testToken;
    delete process.env.TIKTOK_EVENTS_API_TOKEN;
    fallbackSettingsStore.metaPixel.enabled = true;
    fallbackSettingsStore.metaPixel.capiEnabled = true;

    const encryptedToken = encryptMetaToken(testToken);
    const state: MockState = {
      siteSettingsRow: null,
      orders: {},
      outboxRows: [],
      graphCalls: [],
    };
    __testSetDatabaseClient(createMockDb(state));
    const mockFetch = makeMockFetch(state);

    // ── 1. getServerMetaConfig() defensive tests ──────────────────────────────
    state.siteSettingsRow = {
      id: 1,
      meta_pixel_id: testPixelId,
      meta_capi_token_encrypted: encryptedToken,
      integrations: { meta: { pixel_id: testPixelId, enabled: true, capi_enabled: false } },
    };
    let cfg = await getServerMetaConfig();
    verify(cfg.capiEnabled === false && cfg.enabled === true, "Configured row with capi_enabled:false always wins over env/seed fallback");

    state.siteSettingsRow = {
      id: 1,
      meta_pixel_id: testPixelId,
      meta_capi_token_encrypted: encryptedToken,
      integrations: { meta: { pixel_id: "", capi_token: "", capi_enabled: false } },
    };
    cfg = await getServerMetaConfig();
    verify(
      cfg.capiEnabled === false,
      "Configured DB columns with capi_enabled:false in JSONB cannot be overridden by seed-placeholder check",
    );

    state.siteSettingsRow = {
      id: 1,
      meta_pixel_id: testPixelId,
      meta_capi_token_encrypted: encryptedToken,
      integrations: { meta: { pixel_id: testPixelId, enabled: false, capi_enabled: true } },
    };
    cfg = await getServerMetaConfig();
    verify(cfg.enabled === false && cfg.capiEnabled === true, "Configured row with enabled:false always wins over seed default");

    // Truly untouched seed placeholder (no pixel_id / token in row columns or JSONB)
    state.siteSettingsRow = {
      id: 1,
      meta_pixel_id: "",
      meta_capi_token_encrypted: "",
      meta_capi_token: "",
      integrations: { meta: { pixel_id: "", capi_token: "", capi_enabled: false } },
    };
    cfg = await getServerMetaConfig();
    verify(cfg.capiEnabled === true, "Truly untouched seed placeholder preserves env/seed fallback");

    // No DB row at all
    state.siteSettingsRow = null;
    cfg = await getServerMetaConfig();
    verify(cfg.capiEnabled === true && cfg.enabled === true, "Missing DB row falls back to env/seed default");

    // Enable configured row for lifecycle tests
    state.siteSettingsRow = {
      id: 1,
      meta_pixel_id: testPixelId,
      meta_capi_token_encrypted: encryptedToken,
      integrations: { meta: { pixel_id: testPixelId, enabled: true, capi_enabled: true } },
    };

    // ── 2. resolvePurchaseEventTimeSeconds() never defaults to now() ──────────
    const tNull = resolvePurchaseEventTimeSeconds(null);
    const tUndef = resolvePurchaseEventTimeSeconds(undefined);
    const tEmpty = resolvePurchaseEventTimeSeconds("");
    verify(
      tNull.eventTime === 0 && tNull.stale === true && tNull.reason === "missing_event_time" &&
        tUndef.eventTime === 0 && tUndef.reason === "missing_event_time" &&
        tEmpty.eventTime === 0 && tEmpty.reason === "missing_event_time",
      "resolvePurchaseEventTimeSeconds never defaults to now() on missing timestamps",
    );

    const recentIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const postCutoverCreatedAt = new Date(Math.max(Date.parse(META_CAPI_CUTOVER_ISO) + 60_000, Date.now() - 30 * 60 * 1000)).toISOString();
    const preCutoverCreatedAt = "2026-12-20T13:29:59.000Z";

    // Seed orders
    state.orders["ORD-VALID-PENDING"] = {
      id: crypto.randomUUID(),
      order_id: "ORD-VALID-PENDING",
      status: "PENDING",
      created_at: postCutoverCreatedAt,
      customer_phone: "0550112233",
      customer_name: "Test User",
      subtotal: 4950,
      total: 5450,
      pack_id: "PACK1",
      client_user_agent: "Mozilla/5.0 TestAgent",
      client_ip: "41.100.1.1",
    };
    state.orders["ORD-VALID-REVIEW"] = {
      ...state.orders["ORD-VALID-PENDING"],
      id: crypto.randomUUID(),
      order_id: "ORD-VALID-REVIEW",
      status: "REVIEW",
    };
    state.orders["ORD-PRE-CUTOVER"] = {
      ...state.orders["ORD-VALID-PENDING"],
      id: crypto.randomUUID(),
      order_id: "ORD-PRE-CUTOVER",
      created_at: preCutoverCreatedAt,
    };
    state.orders["ORD-NO-UA"] = {
      ...state.orders["ORD-VALID-PENDING"],
      id: crypto.randomUUID(),
      order_id: "ORD-NO-UA",
      client_user_agent: null,
    };

    // ── 3. Purchase fires ONLY on human pre-confirmation -> CONFIRMED post-cutover ─
    const validConfirm = await onOrderStatusChangedMetaCapi(
      {
        orderId: "ORD-VALID-PENDING",
        previousStatus: "PENDING",
        nextStatus: "CONFIRMED",
        statusSource: "admin",
        occurredAt: recentIso,
      },
      { fetchImpl: mockFetch },
    );
    verify(
      validConfirm.enqueued === true && validConfirm.status === "SENT" && validConfirm.eventName === "Purchase",
      "Human admin PENDING -> CONFIRMED on post-cutover order with timestamp sends Purchase",
    );

    const reviewConfirm = await onOrderStatusChangedMetaCapi(
      {
        orderId: "ORD-VALID-REVIEW",
        previousStatus: "REVIEW",
        nextStatus: "CONFIRMED",
        statusSource: "confirmation_staff",
        occurredAt: recentIso,
      },
      { fetchImpl: mockFetch },
    );
    verify(
      reviewConfirm.enqueued === true && reviewConfirm.status === "SENT" && reviewConfirm.eventName === "Purchase",
      "Human confirmation_staff REVIEW -> CONFIRMED sends Purchase",
    );

    // ── 4. Automated sources blocked for Purchase ─────────────────────────────
    const callsBeforeAutomated = state.graphCalls.length;
    for (const badSource of ["courier_api", "courier_excel", "reconciliation", "webhook"] as const) {
      state.orders[`ORD-SRC-${badSource}`] = {
        ...state.orders["ORD-VALID-PENDING"],
        id: crypto.randomUUID(),
        order_id: `ORD-SRC-${badSource}`,
      };
      const res = await onOrderStatusChangedMetaCapi(
        {
          orderId: `ORD-SRC-${badSource}`,
          previousStatus: "PENDING",
          nextStatus: "CONFIRMED",
          statusSource: badSource,
          occurredAt: recentIso,
        },
        { fetchImpl: mockFetch },
      );
      verify(
        res.skipped === true && res.reason === "non_human_status_source",
        `Purchase blocked when statusSource=${badSource}`,
      );
    }
    verify(state.graphCalls.length === callsBeforeAutomated, "0 Graph calls emitted for automated status sources");

    // ── 5. SHIPPED and PUSHED never fire Purchase ─────────────────────────────
    state.orders["ORD-SHIPPED"] = { ...state.orders["ORD-VALID-PENDING"], id: crypto.randomUUID(), order_id: "ORD-SHIPPED" };
    const shippedRes = await onOrderStatusChangedMetaCapi(
      {
        orderId: "ORD-SHIPPED",
        previousStatus: "PENDING",
        nextStatus: "SHIPPED",
        statusSource: "admin",
        occurredAt: recentIso,
      },
      { fetchImpl: mockFetch },
    );
    const pushedRes = await onOrderStatusChangedMetaCapi(
      {
        orderId: "ORD-SHIPPED",
        previousStatus: "PENDING",
        nextStatus: "PUSHED",
        statusSource: "admin",
        occurredAt: recentIso,
      },
      { fetchImpl: mockFetch },
    );
    verify(shippedRes.skipped === true && pushedRes.skipped === true, "SHIPPED and PUSHED never fire Purchase");

    // ── 6. Missing timestamp skips Purchase ───────────────────────────────────
    state.orders["ORD-NO-TS"] = { ...state.orders["ORD-VALID-PENDING"], id: crypto.randomUUID(), order_id: "ORD-NO-TS" };
    const noTsPurchase = await onOrderStatusChangedMetaCapi(
      {
        orderId: "ORD-NO-TS",
        previousStatus: "PENDING",
        nextStatus: "CONFIRMED",
        statusSource: "admin",
      },
      { fetchImpl: mockFetch },
    );
    verify(
      noTsPurchase.skipped === true && noTsPurchase.reason === "missing_event_time",
      "Missing occurrence timestamp skips Purchase without defaulting to now()",
    );

    // ── 7. Pre-cutover order sends nothing (Purchase & OrderDelivered) ────────
    const callsBeforePreCutover = state.graphCalls.length;
    const prePurchase = await onOrderStatusChangedMetaCapi(
      {
        orderId: "ORD-PRE-CUTOVER",
        previousStatus: "PENDING",
        nextStatus: "CONFIRMED",
        statusSource: "admin",
        occurredAt: recentIso,
      },
      { fetchImpl: mockFetch },
    );
    const preDelivered = await onOrderDeliveredMetaCapi(
      {
        orderId: "ORD-PRE-CUTOVER",
        statusSource: "admin",
        occurredAt: recentIso,
      },
      { fetchImpl: mockFetch },
    );
    verify(
      prePurchase.skipped === true &&
        prePurchase.reason === "pre_cutover_order" &&
        preDelivered.skipped === true &&
        preDelivered.reason === "pre_cutover_order" &&
        state.graphCalls.length === callsBeforePreCutover,
      "Pre-cutover order sends nothing (neither Purchase nor OrderDelivered)",
    );

    // ── 8. Courier-sourced DELIVERED sends nothing ────────────────────────────
    state.orders["ORD-COURIER-DELIV"] = {
      ...state.orders["ORD-VALID-PENDING"],
      id: crypto.randomUUID(),
      order_id: "ORD-COURIER-DELIV",
    };
    const callsBeforeCourierDeliv = state.graphCalls.length;
    const outboxBeforeCourierDeliv = state.outboxRows.length;
    await notifyOrderLifecycleStatusChange(
      {
        orderId: "ORD-COURIER-DELIV",
        previousStatus: "SHIPPED",
        nextStatus: "DELIVERED",
        statusSource: "courier_api",
        occurredAt: recentIso,
      },
      { meta: { fetchImpl: mockFetch } },
    );
    verify(
      state.graphCalls.length === callsBeforeCourierDeliv && state.outboxRows.length === outboxBeforeCourierDeliv,
      "Courier-sourced DELIVERED sends nothing (no OrderDelivered and no Purchase backfill)",
    );

    // ── 9. OrderDelivered requires client_user_agent and explicit timestamp ───
    const noUaDeliv = await onOrderDeliveredMetaCapi(
      { orderId: "ORD-NO-UA", statusSource: "admin", occurredAt: recentIso },
      { fetchImpl: mockFetch },
    );
    verify(
      noUaDeliv.skipped === true && noUaDeliv.reason === "missing_client_user_agent",
      "OrderDelivered skipped when client_user_agent is missing",
    );

    const noTsDeliv = await onOrderDeliveredMetaCapi(
      { orderId: "ORD-VALID-PENDING", statusSource: "admin" },
      { fetchImpl: mockFetch },
    );
    verify(
      noTsDeliv.skipped === true && noTsDeliv.reason === "missing_event_time",
      "OrderDelivered skipped when timestamp is missing",
    );

    // ── 10. Valid DELIVERED sends ONLY OrderDelivered (no Purchase backfill) ──
    state.orders["ORD-DELIV-ONLY"] = {
      ...state.orders["ORD-VALID-PENDING"],
      id: crypto.randomUUID(),
      order_id: "ORD-DELIV-ONLY",
    };
    const outboxBeforeValidDeliv = state.outboxRows.length;
    const validDeliv = await onOrderDeliveredMetaCapi(
      { orderId: "ORD-DELIV-ONLY", statusSource: "admin", occurredAt: recentIso },
      { fetchImpl: mockFetch },
    );
    const addedForDeliv = state.outboxRows.slice(outboxBeforeValidDeliv);
    verify(
      validDeliv.enqueued === true &&
        validDeliv.status === "SENT" &&
        addedForDeliv.length === 1 &&
        addedForDeliv[0].event_name === "OrderDelivered",
      "Valid post-cutover DELIVERED with client_user_agent sends ONLY OrderDelivered (no Purchase backfill)",
    );

    console.log(`\nPASS: ${passed}/${passed} Meta CAPI hotfix checks succeeded.`);
  } finally {
    __testResetDatabaseInstance();
    fallbackSettingsStore.metaPixel.enabled = prevFallbackEnabled;
    fallbackSettingsStore.metaPixel.capiEnabled = prevFallbackCapiEnabled;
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
