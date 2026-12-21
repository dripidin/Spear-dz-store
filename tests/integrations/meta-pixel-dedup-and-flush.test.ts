import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";

import { submitCodOrderAction } from "../../src/app/actions/checkout";
import { GET as flushCronGet, POST as flushCronPost } from "../../src/app/api/cron/flush-meta-outbox/route";
import {
  buildMetaPixelHeadScript,
  resolveMetaUsdToDzdRate,
  trackMetaInitiateCheckout,
  trackMetaPageView,
  trackMetaPurchase,
  trackMetaViewContent,
} from "../../src/lib/analytics/meta-pixel";
import { __testResetDatabaseInstance, __testSetDatabaseClient } from "../../src/lib/db";
import { encryptMetaToken, getServerMetaConfig } from "../../src/lib/integrations/meta/capi-service";
import { getStoredFallbackOrders, saveAllFallbackOrders } from "../../src/lib/orders-store";

interface MockDbState {
  siteSettingsRow: Record<string, unknown> | null;
  orders: Array<Record<string, unknown>>;
  orderInserts: number;
  outboxRows: Array<Record<string, unknown>>;
}

function createMockDb(state: MockDbState) {
  function builder(table: string) {
    let op: "select" | "insert" | "update" = "select";
    let payload: Record<string, unknown> | null = null;
    const eqFilters: Array<[string, unknown]> = [];
    const inFilters: Array<[string, unknown[]]> = [];
    const gteFilters: Array<[string, unknown]> = [];

    const execute = async () => {
      if (table === "site_settings") {
        return { data: state.siteSettingsRow, error: null };
      }

      if (table === "products") {
        return {
          data: [
            {
              id: "prod-pack1",
              slug: "pack1",
              name: "Pack 1",
              base_price: 20400,
              stock_quantity: 10,
              status: "PUBLISHED",
              metadata: {},
            },
          ],
          error: null,
        };
      }

      if (table === "orders") {
        if (op === "insert" && payload) {
          state.orderInserts += 1;
          const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...payload };
          state.orders.push(row);
          return { data: row, error: null };
        }
        let rows = [...state.orders];
        for (const [col, val] of eqFilters) {
          rows = rows.filter((r) => String(r[col] ?? "") === String(val ?? ""));
        }
        for (const [col, val] of gteFilters) {
          rows = rows.filter((r) => String(r[col] ?? "") >= String(val ?? ""));
        }
        return { data: rows, error: null };
      }

      if (table === "meta_conversion_events") {
        if (op === "update" && payload) {
          const idEq = eqFilters.find(([c]) => c === "id")?.[1];
          const found = state.outboxRows.find((r) => r.id === idEq);
          if (!found) return { data: null, error: null };
          Object.assign(found, payload);
          return { data: found, error: null };
        }
        let rows = [...state.outboxRows];
        for (const [col, vals] of inFilters) {
          rows = rows.filter((r) => vals.includes(r[col]));
        }
        for (const [col, val] of eqFilters) {
          rows = rows.filter((r) => String(r[col] ?? "") === String(val ?? ""));
        }
        return { data: rows, error: null };
      }

      return { data: [], error: null };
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
      in: (col: string, vals: unknown[]) => {
        inFilters.push([col, vals]);
        return b;
      },
      gte: (col: string, val: unknown) => {
        gteFilters.push([col, val]);
        return b;
      },
      lte: () => b,
      lt: () => b,
      or: () => b,
      orEquals: () => b,
      order: () => b,
      limit: () => b,
      single: async () => {
        const res = await execute();
        const first = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
        return { data: first, error: first ? res.error : { code: "PGRST116", message: "not found" } };
      },
      maybeSingle: async () => {
        const res = await execute();
        const first = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
        return { data: first, error: res.error };
      },
      // biome-ignore lint/suspicious/noThenProperty: test mock Supabase query builder
      then: (resolve: (v: unknown) => unknown, reject?: (r: unknown) => unknown) => execute().then(resolve, reject),
    };
    return b;
  }

  return { from: (table: string) => builder(table) } as any;
}

async function runTests() {
  const prevStored = structuredClone(getStoredFallbackOrders());
  const prevWindow = (globalThis as any).window;
  const prevFetch = globalThis.fetch;
  const prevEnv = {
    CRON_SECRET: process.env.CRON_SECRET,
    META_PIXEL_ID: process.env.META_PIXEL_ID,
    NEXT_PUBLIC_META_PIXEL_ID: process.env.NEXT_PUBLIC_META_PIXEL_ID,
    META_CAPI_TOKEN: process.env.META_CAPI_TOKEN,
    META_TOKEN_ENCRYPTION_KEY: process.env.META_TOKEN_ENCRYPTION_KEY,
    META_USD_TO_DZD_RATE: process.env.META_USD_TO_DZD_RATE,
    NEXT_PUBLIC_META_USD_TO_DZD_RATE: process.env.NEXT_PUBLIC_META_USD_TO_DZD_RATE,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
  };

  let passed = 0;
  function verify(cond: boolean, label: string) {
    assert.ok(cond, label);
    passed += 1;
    console.log(`  [PASS] ${String(passed).padStart(2, "0")}: ${label}`);
  }

  try {
    const testPixelId = "1865890014396791";
    const testKey = crypto.randomBytes(32).toString("hex");
    const testToken = "EAA_TEST_SYNTHETIC_FLUSH_TOKEN_1234567890";
    process.env.META_TOKEN_ENCRYPTION_KEY = testKey;
    process.env.CRON_SECRET = "test-flush-cron-secret-0123456789abcdef0123456789";
    process.env.META_PIXEL_ID = testPixelId;
    process.env.NEXT_PUBLIC_META_PIXEL_ID = testPixelId;
    process.env.META_CAPI_TOKEN = testToken;
    process.env.META_USD_TO_DZD_RATE = "999";
    process.env.NEXT_PUBLIC_META_USD_TO_DZD_RATE = "999";
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_CHAT_ID;

    const encryptedToken = encryptMetaToken(testToken);
    const recentCreatedAt = new Date(Date.now() - 2 * 60 * 1000).toISOString();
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
            usd_to_dzd_rate: 280,
          },
        },
      },
      orders: [
        {
          id: crypto.randomUUID(),
          order_id: "PACK1-EXISTING-999",
          pack_id: "PACK1",
          phone: "0550123456",
          customer_phone: "0550123456",
          is_spam: false,
          risk_decision: "ALLOW",
          created_at: recentCreatedAt,
          metadata: { packId: "PACK1" },
        },
      ],
      orderInserts: 0,
      outboxRows: [
        {
          id: crypto.randomUUID(),
          event_name: "Purchase",
          event_id: "purchase:PACK1-FLUSH-1",
          order_id: "PACK1-FLUSH-1",
          pixel_id: testPixelId,
          action_source: "website",
          event_time: Math.floor(Date.now() / 1000) - 60,
          event_source_url: "https://speardz.vercel.app/",
          user_data: { ph: ["abc"] },
          custom_data: { currency: "USD", value: 17.68 },
          status: "PENDING",
          attempt_count: 0,
          max_attempts: 8,
          next_attempt_at: new Date(Date.now() - 10_000).toISOString(),
        },
      ],
    };

    __testSetDatabaseClient(createMockDb(state));
    saveAllFallbackOrders([]);

    const fetchUrls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      fetchUrls.push(String(input));
      return new Response(JSON.stringify({ events_received: 1, fbtrace_id: "trace_flush_ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    // ── 1. Server-side 10-minute duplicate guard in submitCodOrderAction ──────
    const dupRes = await submitCodOrderAction({
      customerName: "Test Buyer",
      customerPhone: "+213 550 12 34 56",
      wilayaCode: 16,
      wilayaName: "الجزائر",
      communeName: "الجزائر الوسطى",
      deliveryType: "DOMICILE",
      deliveryAddress: "Centre",
      packId: "PACK1",
      productName: "Pack 1",
      quantity: 1,
      productPrice: 20400,
      shippingFee: 500,
      totalPayable: 20900,
      idempotencyKey: `idemp-brand-new-${Date.now()}`,
    });
    if (!dupRes.success) console.error("dupRes failure:", dupRes);
    const metaOrTelegramCalls = fetchUrls.filter((u) => u.includes("graph.facebook.com") || u.includes("api.telegram.org"));
    verify(
      dupRes.success === true &&
        dupRes.orderNumber === "PACK1-EXISTING-999" &&
        Boolean(dupRes.redirectUrl?.includes("dup=1")) &&
        state.orderInserts === 0 &&
        metaOrTelegramCalls.length === 0,
      "10-minute duplicate guard returns existing order with dup=1, 0 DB inserts, and 0 Meta/Telegram calls",
    );

    // ── 2. meta-pixel.ts uses fbq('trackSingle', activePixelId, ...) ─────────
    const headScript = buildMetaPixelHeadScript({
      pixelId: testPixelId,
      enabled: true,
      scope: "all",
      pages: [],
      usdToDzdRate: 280,
    });
    verify(
      headScript.includes("fbq('trackSingle', pixelId, 'PageView')") && !headScript.includes("fbq('track',"),
      "Head script uses fbq('trackSingle', pixelId, 'PageView') instead of fbq('track', ...)",
    );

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

    trackMetaPageView();
    trackMetaViewContent({ contentId: "PACK1", contentName: "Pack 1", priceDzd: 2800 });
    trackMetaInitiateCheckout({ contentId: "PACK1", contentName: "Pack 1", valueDzd: 2800 });
    trackMetaPurchase({ orderNumber: "SPEAR-1001", contentId: "PACK1", contentName: "Pack 1", subtotalDzd: 2800 });

    verify(
      fbqCalls.length === 4 && fbqCalls.every((c) => c[0] === "trackSingle" && c[1] === testPixelId),
      "All meta-pixel.ts helpers call fbq('trackSingle', activePixelId, ...) with zero broadcast fbq('track')",
    );
    const purchaseCall = fbqCalls[3];
    verify(
      purchaseCall[2] === "Purchase" &&
        (purchaseCall[3] as Record<string, unknown>).value === 10 &&
        (purchaseCall[4] as Record<string, unknown>).eventID === "purchase:SPEAR-1001",
      "trackMetaPurchase passes purchase:<orderNumber> eventID to trackSingle and computes value with settings rate (2800 / 280 = 10 USD)",
    );

    // ── 3. confirmation/page.tsx uses trackMetaPurchase (never Lead) & rejects SPEAR-CONFIRM ─
    const callsBeforePlaceholder = fbqCalls.length;
    trackMetaPurchase({ orderNumber: "", contentId: "PACK1", contentName: "Pack 1", subtotalDzd: 2800 });
    trackMetaPurchase({ orderNumber: "SPEAR-CONFIRM", contentId: "PACK1", contentName: "Pack 1", subtotalDzd: 2800 });
    const confirmSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/(storefront)/checkout/confirmation/page.tsx"),
      "utf8",
    );
    verify(
      fbqCalls.length === callsBeforePlaceholder &&
        confirmSrc.includes("trackMetaPurchase(") &&
        !confirmSrc.includes("trackMetaLead(") &&
        confirmSrc.includes('rawOrderNumber.toUpperCase() === "SPEAR-CONFIRM"') &&
        confirmSrc.includes("isDuplicate"),
      "confirmation/page.tsx emits Purchase (never Lead) and skips SPEAR-CONFIRM, missing, or duplicate orderNumber",
    );

    // ── 4. Exchange rate reads site_settings ONLY (ignores env override 999) ─
    const serverCfg = await getServerMetaConfig();
    const clientRate = resolveMetaUsdToDzdRate();
    delete (globalThis as any).window.__orvaMetaUsdToDzdRate;
    const clientFallbackRate = resolveMetaUsdToDzdRate();
    verify(
      serverCfg.usdToDzdRate === 280 && clientRate === 280 && clientFallbackRate === 245,
      "Exchange rate reads site_settings (280) and ignores META_USD_TO_DZD_RATE / NEXT_PUBLIC_META_USD_TO_DZD_RATE env",
    );

    // ── 5. Lightweight /api/cron/flush-meta-outbox & vercel.json ─────────────
    const unauthRes = await flushCronGet(new NextRequest("http://localhost:3000/api/cron/flush-meta-outbox/"));
    verify(unauthRes.status === 401, "/api/cron/flush-meta-outbox rejects unauthenticated request with 401");

    const graphCallsBeforeFlush = fetchUrls.filter((u) => u.includes("graph.facebook.com")).length;
    const authRes = await flushCronPost(
      new NextRequest("http://localhost:3000/api/cron/flush-meta-outbox/", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );
    const authJson = await authRes.json();
    const graphCallsAfterFlush = fetchUrls.filter((u) => u.includes("graph.facebook.com")).length;
    verify(
      authRes.status === 200 &&
        authJson.success === true &&
        authJson.flushResult?.sent === 1 &&
        graphCallsAfterFlush - graphCallsBeforeFlush === 1,
      "/api/cron/flush-meta-outbox flushes due Meta outbox rows when authorized with CRON_SECRET",
    );

    const vercelConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), "vercel.json"), "utf8"));
    const ghWorkflow = fs.readFileSync(
      path.join(process.cwd(), ".github/workflows/flush-meta-outbox.yml"),
      "utf8",
    );
    verify(
      vercelConfig?.schedules?.["flush-meta-capi-outbox"]?.path === "/api/cron/flush-meta-outbox/" &&
        vercelConfig?.schedules?.["flush-meta-capi-outbox"]?.schedule === "0 3 * * *" &&
        ghWorkflow.includes('cron: "*/15 * * * *"') &&
        ghWorkflow.includes("secrets.CRON_SECRET"),
      "vercel.json schedules daily flush (0 3 * * *) and GitHub Actions workflow runs every 15m using secrets.CRON_SECRET",
    );

    console.log(`\nPASS: ${passed}/${passed} Commit 2 checks succeeded.`);
  } finally {
    __testResetDatabaseInstance();
    saveAllFallbackOrders(prevStored);
    (globalThis as any).window = prevWindow;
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
