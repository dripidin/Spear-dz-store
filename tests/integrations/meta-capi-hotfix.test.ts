import { passesInitiateCheckoutHumanGate, trackMetaPurchase } from "../../src/lib/analytics/meta-pixel";
import { __testResetDatabaseInstance, __testSetDatabaseClient } from "../../src/lib/db";
import {
  encryptMetaToken,
  getServerMetaConfig,
  META_CAPI_CUTOVER_ISO,
  onOrderCreatedMetaCapi,
  onOrderDeliveredMetaCapi,
  onOrderStatusChangedMetaCapi,
  resolvePurchaseEventTimeSeconds,
} from "../../src/lib/integrations/meta/capi-service";
import { notifyOrderLifecycleStatusChange } from "../../src/lib/integrations/order-lifecycle-signals";
import { mutateOrderRiskDisposition } from "../../src/lib/risk/spams-service";
import { fallbackSettingsStore } from "../../src/lib/settings/settings-store";
import assert from "node:assert/strict";
import crypto from "node:crypto";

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
        if (op === "update" && payload) {
          for (const row of Object.values(state.orders)) {
            const matchedEq =
              eqFilters.length > 0 && eqFilters.every(([col, val]) => String(row[col] ?? "") === String(val));
            if (matchedEq) {
              Object.assign(row, payload);
              return { data: row, error: null };
            }
          }
          return { data: null, error: null };
        }
        for (const row of Object.values(state.orders)) {
          const matchedOr =
            orPairs.length > 0 && orPairs.some(([col, val]) => val != null && String(row[col] ?? "") === String(val));
          const matchedEq =
            eqFilters.length > 0 && eqFilters.every(([col, val]) => String(row[col] ?? "") === String(val));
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
  const prevWindow = (globalThis as any).window;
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
      meta_usd_to_dzd_rate: 280,
      integrations: { meta: { pixel_id: testPixelId, enabled: true, capi_enabled: false, usd_to_dzd_rate: 280 } },
    };
    let cfg = await getServerMetaConfig();
    verify(
      cfg.capiEnabled === false && cfg.enabled === true && cfg.orderDeliveredEnabled === true,
      "Configured row with capi_enabled:false always wins; orderDeliveredEnabled defaults to true",
    );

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
    verify(
      cfg.enabled === false && cfg.capiEnabled === true,
      "Configured row with enabled:false always wins over seed default",
    );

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

    // Enable configured row with site_settings rate 280 (OrderDelivered OFF by default)
    state.siteSettingsRow = {
      id: 1,
      meta_pixel_id: testPixelId,
      meta_capi_token_encrypted: encryptedToken,
      meta_usd_to_dzd_rate: 280,
      integrations: { meta: { pixel_id: testPixelId, enabled: true, capi_enabled: true, usd_to_dzd_rate: 280 } },
    };

    // ── 2. resolvePurchaseEventTimeSeconds() never defaults to now() ──────────
    const tNull = resolvePurchaseEventTimeSeconds(null);
    const tUndef = resolvePurchaseEventTimeSeconds(undefined);
    const tEmpty = resolvePurchaseEventTimeSeconds("");
    verify(
      tNull.eventTime === 0 &&
        tNull.stale === true &&
        tNull.reason === "missing_event_time" &&
        tUndef.eventTime === 0 &&
        tUndef.reason === "missing_event_time" &&
        tEmpty.eventTime === 0 &&
        tEmpty.reason === "missing_event_time",
      "resolvePurchaseEventTimeSeconds never defaults to now() on missing timestamps",
    );

    const recentIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const postCutoverCreatedAt = new Date(
      Math.max(Date.parse(META_CAPI_CUTOVER_ISO) + 60_000, Date.now() - 30 * 60 * 1000),
    ).toISOString();
    const preCutoverCreatedAt = "2026-12-20T13:29:59.000Z";

    // ── 3. New real order -> EXACTLY ONE Purchase with matching browser & server event_id ─
    const fbqCalls: unknown[][] = [];
    const sessionMap = new Map<string, string>();
    (globalThis as any).window = {
      location: { pathname: "/checkout/confirmation", hostname: "speardz.vercel.app" },
      _metaPixelId: testPixelId,
      __orvaMetaUsdToDzdRate: 280,
      fbq: (...args: unknown[]) => fbqCalls.push(args),
      sessionStorage: {
        getItem: (k: string) => sessionMap.get(k) ?? null,
        setItem: (k: string, v: string) => sessionMap.set(k, v),
      },
    };

    const callsBeforeNewOrder = state.graphCalls.length;
    const serverPurchase = await onOrderCreatedMetaCapi(
      {
        orderNumber: "ORD-REAL-100",
        customerName: "Real Buyer",
        customerPhone: "0550112233",
        wilayaName: "الجزائر",
        communeName: "الجزائر الوسطى",
        packId: "PACK1",
        productName: "Pack 1",
        subtotal: 2800,
        totalPayable: 3300,
        createdAt: postCutoverCreatedAt,
        clientUserAgent: "Mozilla/5.0 TestAgent",
        clientIp: "41.100.1.1",
      },
      { fetchImpl: mockFetch },
    );
    trackMetaPurchase({
      orderNumber: "ORD-REAL-100",
      contentId: "PACK1",
      contentName: "Pack 1",
      subtotalDzd: 2800,
    });
    const serverPayloadData = (
      (state.graphCalls[callsBeforeNewOrder]?.body?.data ?? []) as Array<Record<string, unknown>>
    )[0];
    const browserCall = fbqCalls[0];
    verify(
      serverPurchase.enqueued === true &&
        serverPurchase.status === "SENT" &&
        serverPurchase.eventName === "Purchase" &&
        serverPurchase.eventId === "purchase:ORD-REAL-100" &&
        state.graphCalls.length - callsBeforeNewOrder === 1 &&
        serverPayloadData?.event_name === "Purchase" &&
        serverPayloadData?.event_id === "purchase:ORD-REAL-100" &&
        (serverPayloadData?.custom_data as Record<string, unknown>)?.value === 10 &&
        browserCall?.[0] === "trackSingle" &&
        browserCall?.[1] === testPixelId &&
        browserCall?.[2] === "Purchase" &&
        (browserCall?.[3] as Record<string, unknown>)?.value === 10 &&
        (browserCall?.[4] as Record<string, unknown>)?.eventID === "purchase:ORD-REAL-100",
      "New real order fires exactly ONE Purchase on server & browser with matching event_id purchase:<orderNumber> and rate 280",
    );

    // ── 4. Confirm / Push / Ship / Return -> ZERO Meta events ────────────────
    state.orders["ORD-REAL-100"] = {
      id: crypto.randomUUID(),
      order_id: "ORD-REAL-100",
      status: "PENDING",
      payment_status: "UNPAID",
      created_at: postCutoverCreatedAt,
      customer_phone: "0550112233",
      customer_name: "Real Buyer",
      subtotal: 2800,
      total: 3300,
      pack_id: "PACK1",
      client_user_agent: "Mozilla/5.0 TestAgent",
      client_ip: "41.100.1.1",
    };

    const callsBeforeStatusChanges = state.graphCalls.length;
    const outboxBeforeStatusChanges = state.outboxRows.length;

    const statusSequence: Array<[string, string, string]> = [
      ["PENDING", "CONFIRMED", "admin"],
      ["PENDING", "CONFIRMED", "confirmation_staff"],
      ["CONFIRMED", "PUSHED", "admin"],
      ["PUSHED", "SHIPPED", "courier_api"],
      ["SHIPPED", "RETURNED", "courier_api"],
    ];

    for (const [prev, next, src] of statusSequence) {
      await notifyOrderLifecycleStatusChange(
        {
          orderId: "ORD-REAL-100",
          previousStatus: prev,
          nextStatus: next,
          statusSource: src,
          occurredAt: recentIso,
        },
        { meta: { fetchImpl: mockFetch } },
      );
      const directStatus = await onOrderStatusChangedMetaCapi(
        {
          orderId: "ORD-REAL-100",
          previousStatus: prev,
          nextStatus: next,
          statusSource: src,
          occurredAt: recentIso,
        },
        { fetchImpl: mockFetch },
      );
      assert.equal(directStatus.skipped, true);
    }

    verify(
      state.graphCalls.length === callsBeforeStatusChanges && state.outboxRows.length === outboxBeforeStatusChanges,
      "Confirm / push / ship / return emit ZERO Meta events",
    );

    // ── 5. Spam-quarantined order -> ZERO Meta events ─────────────────────────
    const callsBeforeSpam = state.graphCalls.length;
    const spamCreate = await onOrderCreatedMetaCapi(
      {
        orderNumber: "ORD-SPAM-200",
        customerName: "Spam Buyer",
        customerPhone: "0550998877",
        packId: "PACK1",
        productName: "Pack 1",
        subtotal: 2800,
        createdAt: postCutoverCreatedAt,
        isSpam: true,
      },
      { fetchImpl: mockFetch },
    );
    verify(
      spamCreate.skipped === true &&
        spamCreate.reason === "spam_quarantined" &&
        state.graphCalls.length === callsBeforeSpam,
      "Spam-quarantined order sends ZERO Meta events",
    );

    // ── 6. Rescued spam order -> EXACTLY ONE Purchase (purchase:<orderNumber>) ─
    state.orders["ORD-SPAM-200"] = {
      id: crypto.randomUUID(),
      order_id: "ORD-SPAM-200",
      status: "pending",
      is_spam: true,
      risk_score: 75,
      risk_level: "HIGH",
      risk_decision: "SPAM",
      created_at: postCutoverCreatedAt,
      customer_phone: "0550998877",
      customer_name: "Spam Buyer",
      subtotal: 2800,
      total: 3300,
      pack_id: "PACK1",
      product_name: "Pack 1",
      client_user_agent: "Mozilla/5.0 TestAgent",
      client_ip: "41.100.1.2",
      metadata: { packId: "PACK1" },
    };

    const callsBeforeRescue = state.graphCalls.length;
    const rescueRes = await mutateOrderRiskDisposition({
      orderId: "ORD-SPAM-200",
      action: "MOVE_TO_ORDERS",
      actor: "admin:test",
      metaOptions: { fetchImpl: mockFetch },
    });
    const rescuePayload = (
      (state.graphCalls[callsBeforeRescue]?.body?.data ?? []) as Array<Record<string, unknown>>
    )[0];
    verify(
      rescueRes.found === true &&
        rescueRes.isSpam === false &&
        rescueRes.leadSignalDispatched === true &&
        state.graphCalls.length - callsBeforeRescue === 1 &&
        rescuePayload?.event_name === "Purchase" &&
        rescuePayload?.event_id === "purchase:ORD-SPAM-200",
      "Rescuing a quarantined spam order sends Purchase ONCE with event_id purchase:<orderNumber>",
    );

    // Re-attempting rescue or duplicate Purchase for the same order -> 0 extra Meta calls
    state.orders["ORD-SPAM-200"].is_spam = true;
    const callsBeforeSecondRescue = state.graphCalls.length;
    await mutateOrderRiskDisposition({
      orderId: "ORD-SPAM-200",
      action: "TRUST_SENDER",
      actor: "admin:test",
      metaOptions: { fetchImpl: mockFetch },
    });
    verify(
      state.graphCalls.length === callsBeforeSecondRescue,
      "Second rescue of already-dispatched order emits ZERO duplicate Meta calls",
    );

    // ── 7. Pre-cutover order & missing timestamp -> ZERO events ───────────────
    const callsBeforeGuardChecks = state.graphCalls.length;
    const preCutoverRes = await onOrderCreatedMetaCapi(
      {
        orderNumber: "ORD-PRE-CUTOVER",
        subtotal: 2800,
        packId: "PACK1",
        createdAt: preCutoverCreatedAt,
      },
      { fetchImpl: mockFetch },
    );
    const missingTsRes = await onOrderCreatedMetaCapi(
      {
        orderNumber: "ORD-MISSING-TS",
        subtotal: 2800,
        packId: "PACK1",
        createdAt: null,
      },
      { fetchImpl: mockFetch },
    );
    const placeholderRes = await onOrderCreatedMetaCapi(
      {
        orderNumber: "SPEAR-CONFIRM",
        subtotal: 2800,
        packId: "PACK1",
        createdAt: postCutoverCreatedAt,
      },
      { fetchImpl: mockFetch },
    );
    verify(
      preCutoverRes.skipped === true &&
        preCutoverRes.reason === "pre_cutover_order" &&
        missingTsRes.skipped === true &&
        missingTsRes.reason === "missing_event_time" &&
        placeholderRes.skipped === true &&
        placeholderRes.reason === "missing_order_number" &&
        state.graphCalls.length === callsBeforeGuardChecks,
      "Pre-cutover orders, missing timestamps, and SPEAR-CONFIRM send ZERO events",
    );

    // ── 8. OrderDelivered ON by default (any source incl. courier sync) ───────
    const outboxBeforeDeliv = state.outboxRows.length;
    const callsBeforeDeliv = state.graphCalls.length;
    const courierDelivRes = await onOrderDeliveredMetaCapi(
      { orderId: "ORD-REAL-100", statusSource: "courier_api", occurredAt: recentIso },
      { fetchImpl: mockFetch },
    );
    const addedDeliv = state.outboxRows.slice(outboxBeforeDeliv);
    const delivPayload = ((state.graphCalls[callsBeforeDeliv]?.body?.data ?? []) as Array<Record<string, unknown>>)[0];
    const delivCustom = (delivPayload?.custom_data ?? {}) as Record<string, unknown>;
    verify(
      courierDelivRes.enqueued === true &&
        courierDelivRes.status === "SENT" &&
        addedDeliv.length === 1 &&
        addedDeliv[0].event_name === "OrderDelivered" &&
        addedDeliv[0].event_id === "delivered:ORD-REAL-100" &&
        delivCustom.payment_method === "COD" &&
        delivCustom.payment_status === "UNPAID" &&
        delivCustom.currency === "USD" &&
        delivCustom.value === 10,
      "Delivered new order (courier sync included) emits ONE OrderDelivered with payment_method=COD, payment_status=UNPAID, rate=280, and NO Purchase",
    );

    // Repeat sync -> 0 duplicate Graph calls
    const callsBeforeRepeat = state.graphCalls.length;
    const repeatDelivRes = await onOrderDeliveredMetaCapi(
      { orderId: "ORD-REAL-100", statusSource: "courier_api", occurredAt: recentIso },
      { fetchImpl: mockFetch },
    );
    verify(
      repeatDelivRes.duplicate === true && state.graphCalls.length === callsBeforeRepeat,
      "Repeat DELIVERED sync emits ZERO duplicate events",
    );

    // Restored pre-cutover order -> 0 events
    state.orders["ORD-PRE-DELIV"] = {
      ...state.orders["ORD-REAL-100"],
      id: crypto.randomUUID(),
      order_id: "ORD-PRE-DELIV",
      created_at: preCutoverCreatedAt,
    };
    const callsBeforePreDeliv = state.graphCalls.length;
    const preDelivRes = await onOrderDeliveredMetaCapi(
      { orderId: "ORD-PRE-DELIV", statusSource: "courier_api", occurredAt: recentIso },
      { fetchImpl: mockFetch },
    );
    verify(
      preDelivRes.skipped === true &&
        preDelivRes.reason === "pre_cutover_order" &&
        state.graphCalls.length === callsBeforePreDeliv,
      "Restored pre-cutover delivered order emits ZERO OrderDelivered events",
    );

    // Delivery older than 7 days -> 0 Graph calls (marked stale)
    const oldDeliveryIso = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    state.orders["ORD-OLD-DELIV"] = {
      ...state.orders["ORD-REAL-100"],
      id: crypto.randomUUID(),
      order_id: "ORD-OLD-DELIV",
      created_at: postCutoverCreatedAt,
    };
    const callsBeforeOldDeliv = state.graphCalls.length;
    const oldDelivRes = await onOrderDeliveredMetaCapi(
      { orderId: "ORD-OLD-DELIV", statusSource: "courier_api", occurredAt: oldDeliveryIso },
      { fetchImpl: mockFetch },
    );
    verify(
      oldDelivRes.skipped === true && oldDelivRes.stale === true && state.graphCalls.length === callsBeforeOldDeliv,
      "Delivery older than 7 days emits ZERO Graph calls",
    );

    // Setting order_delivered_enabled:false -> 0 events
    state.siteSettingsRow = {
      id: 1,
      meta_pixel_id: testPixelId,
      meta_capi_token_encrypted: encryptedToken,
      meta_usd_to_dzd_rate: 280,
      integrations: {
        meta: {
          pixel_id: testPixelId,
          enabled: true,
          capi_enabled: true,
          order_delivered_enabled: false,
          usd_to_dzd_rate: 280,
        },
      },
    };
    state.orders["ORD-DELIV-OFF"] = {
      ...state.orders["ORD-REAL-100"],
      id: crypto.randomUUID(),
      order_id: "ORD-DELIV-OFF",
    };
    const callsBeforeOff = state.graphCalls.length;
    const offRes = await onOrderDeliveredMetaCapi(
      { orderId: "ORD-DELIV-OFF", statusSource: "admin", occurredAt: recentIso },
      { fetchImpl: mockFetch },
    );
    verify(
      offRes.skipped === true &&
        offRes.reason === "order_delivered_disabled" &&
        state.graphCalls.length === callsBeforeOff,
      "order_delivered_enabled:false skips OrderDelivered completely",
    );

    // ── 9. InitiateCheckout human-signal gate (pass & fail cases) ─────────────
    verify(
      passesInitiateCheckoutHumanGate({
        honeypot: "",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
        webdriver: false,
        keystrokeCount: 1,
        pointerOrScrollCount: 1,
        pageDwellMs: 2500,
      }).allowed === true,
      "InitiateCheckout human gate PASSES for genuine user interaction after min dwell",
    );
    verify(
      passesInitiateCheckoutHumanGate({
        honeypot: "http://spam.example",
        userAgent: "Mozilla/5.0",
        webdriver: false,
        keystrokeCount: 5,
        pointerOrScrollCount: 3,
        pageDwellMs: 5000,
      }).reason === "honeypot_filled" &&
        passesInitiateCheckoutHumanGate({
          honeypot: "",
          userAgent: "Mozilla/5.0 HeadlessChrome/120.0.0.0",
          webdriver: false,
          keystrokeCount: 5,
          pointerOrScrollCount: 3,
          pageDwellMs: 5000,
        }).reason === "headless_user_agent" &&
        passesInitiateCheckoutHumanGate({
          honeypot: "",
          userAgent: "Mozilla/5.0",
          webdriver: true,
          keystrokeCount: 5,
          pointerOrScrollCount: 3,
          pageDwellMs: 5000,
        }).reason === "headless_user_agent" &&
        passesInitiateCheckoutHumanGate({
          honeypot: "",
          userAgent: "Mozilla/5.0",
          webdriver: false,
          keystrokeCount: 0,
          pointerOrScrollCount: 0,
          pageDwellMs: 5000,
        }).reason === "no_real_interaction" &&
        passesInitiateCheckoutHumanGate({
          honeypot: "",
          userAgent: "Mozilla/5.0",
          webdriver: false,
          keystrokeCount: 2,
          pointerOrScrollCount: 1,
          pageDwellMs: 400,
        }).reason === "min_dwell_not_met",
      "InitiateCheckout human gate FAILS on honeypot, headless UA, webdriver, zero interaction, and insufficient dwell",
    );

    console.log(`\nPASS: ${passed}/${passed} Meta CAPI business-rule checks succeeded.`);
  } finally {
    __testResetDatabaseInstance();
    (globalThis as any).window = prevWindow;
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
