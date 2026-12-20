import { toStoreProduct } from "@/lib/catalog/server";

import nextConfigFactory from "../../next.config.mjs";
import { runMigration } from "../../scripts/migrate-speardz-data.mjs";
import assert from "node:assert/strict";
import path from "node:path";

type MutationRecord = {
  client: "source" | "target";
  tableOrBucket: string;
  op: "insert" | "update" | "upsert" | "delete" | "upload";
};

function createMockClient(
  label: "source" | "target",
  fixtures: Record<string, unknown[]>,
  mutations: MutationRecord[],
) {
  const buildQuery = (table: string) => {
    const rows = fixtures[table] ?? [];
    const chain = {
      select() {
        return chain;
      },
      order() {
        return Promise.resolve({ data: rows, error: null });
      },
      range() {
        return Promise.resolve({ data: rows, error: null });
      },
      limit() {
        return Promise.resolve({ data: rows.slice(0, 1), error: null });
      },
      eq() {
        return chain;
      },
      single() {
        return Promise.resolve({ data: rows[0] ?? null, error: null });
      },
      // biome-ignore lint/suspicious/noThenProperty: mock Supabase PostgREST query builder is thenable
      then(onFulfilled: (value: { data: unknown[]; error: null }) => unknown, onRejected?: (err: unknown) => unknown) {
        return Promise.resolve({ data: rows, error: null }).then(onFulfilled, onRejected);
      },
      insert() {
        mutations.push({ client: label, tableOrBucket: table, op: "insert" });
        return chain;
      },
      update() {
        mutations.push({ client: label, tableOrBucket: table, op: "update" });
        return chain;
      },
      upsert() {
        mutations.push({ client: label, tableOrBucket: table, op: "upsert" });
        return chain;
      },
      delete() {
        mutations.push({ client: label, tableOrBucket: table, op: "delete" });
        return chain;
      },
    };
    return chain;
  };

  return {
    from(table: string) {
      return buildQuery(table);
    },
    storage: {
      from(bucket: string) {
        return {
          async upload() {
            mutations.push({ client: label, tableOrBucket: bucket, op: "upload" });
            return { data: null, error: null };
          },
          getPublicUrl(remotePath: string) {
            return { data: { publicUrl: `https://mock.storage/${bucket}/${remotePath}` } };
          },
        };
      },
    },
  };
}

async function runTests() {
  console.log("── Slug Mapping, 301 Redirects & Migration Metadata Tests ──");
  let passed = 0;
  function verify(cond: boolean, label: string) {
    assert.ok(cond, label);
    passed += 1;
    console.log(`  [PASS] ${String(passed).padStart(2, "0")}: ${label}`);
  }

  // 1. toStoreProduct() resolves DB slugs through STOREFRONT_PACK_ALIASES
  const expectedPacks = [
    { slug: "pack_hightech_5in1", price: 20400, orig: 24900, boxCount: 5, highlightCount: 5 },
    { slug: "pack_sound_4in1", price: 6600, orig: 10500, boxCount: 4, highlightCount: 4 },
    { slug: "speaker_mic_bs232", price: 5600, orig: 7500, boxCount: 1, highlightCount: 4 },
  ];

  for (const spec of expectedPacks) {
    const product = toStoreProduct({
      id: `id-${spec.slug}`,
      name: `Test ${spec.slug}`,
      name_fr: null,
      slug: spec.slug,
      sku: spec.slug.toUpperCase(),
      short_description: "Short",
      description: "Desc",
      base_price: spec.price,
      original_price: spec.orig,
      status: "PUBLISHED",
      is_featured: true,
      stock_quantity: 50,
      metadata: { images: ["/images/products/pack.jpg"] },
      created_at: "2026-12-19T00:00:00Z",
      updated_at: "2026-12-19T00:00:00Z",
    });

    verify(product.route === `/p/${spec.slug}/`, `${spec.slug}: route is /p/${spec.slug}/ (got ${product.route})`);
    verify(
      product.landing.boxItems.length === spec.boxCount,
      `${spec.slug}: boxItems count is ${spec.boxCount} (got ${product.landing.boxItems.length})`,
    );
    verify(
      product.landing.highlightsAr.length === spec.highlightCount,
      `${spec.slug}: highlightsAr count is ${spec.highlightCount} (got ${product.landing.highlightsAr.length})`,
    );
  }

  // 2. next.config.mjs redirects() contains all 6 HTTP 301 rules
  const cfg = nextConfigFactory("phase-production-build");
  assert.ok(cfg.redirects, "next.config.mjs must define redirects()");
  const redirects = await cfg.redirects();
  const expectedRedirects = [
    { source: "/pack1", destination: "/p/pack_hightech_5in1/" },
    { source: "/pack1/", destination: "/p/pack_hightech_5in1/" },
    { source: "/pack2", destination: "/p/pack_sound_4in1/" },
    { source: "/pack2/", destination: "/p/pack_sound_4in1/" },
    { source: "/pack3", destination: "/p/speaker_mic_bs232/" },
    { source: "/pack3/", destination: "/p/speaker_mic_bs232/" },
    { source: "/pack-2", destination: "/p/pack_sound_4in1/" },
    { source: "/pack-2/", destination: "/p/pack_sound_4in1/" },
    { source: "/pack-3", destination: "/p/speaker_mic_bs232/" },
    { source: "/pack-3/", destination: "/p/speaker_mic_bs232/" },
    { source: "/speaker", destination: "/p/speaker_mic_bs232/" },
    { source: "/speaker/", destination: "/p/speaker_mic_bs232/" },
  ];

  for (const rule of expectedRedirects) {
    const found = redirects.find(
      (r: { source: string; destination: string; statusCode?: number; permanent?: boolean }) =>
        r.source === rule.source &&
        r.destination === rule.destination &&
        r.statusCode === 301 &&
        r.permanent === undefined,
    );
    verify(Boolean(found), `301 redirect: ${rule.source} -> ${rule.destination}`);
  }

  const hasLegacyOrvaRedirect = redirects.some(
    (r: { destination?: string; has?: Array<{ value?: string }> }) =>
      r.destination?.includes("orva-store") || r.has?.some((h) => h.value?.includes("orva-store")),
  );
  verify(!hasLegacyOrvaRedirect, "No orva-store.com redirect remains in next.config.mjs");

  const hasTargetStoragePattern = (cfg.images?.remotePatterns ?? []).some(
    (p: { hostname?: string }) => p.hostname === "tpngekdhrgfbgtsemtzu.supabase.co",
  );
  const hasOrvaRemotePattern = (cfg.images?.remotePatterns ?? []).some((p: { hostname?: string }) =>
    p.hostname?.includes("orva-store"),
  );
  verify(
    hasTargetStoragePattern && !hasOrvaRemotePattern,
    "images.remotePatterns includes tpngekdhrgfbgtsemtzu.supabase.co and excludes orva-store.com",
  );

  // 3. Migration script in --dry-run builds exact buildLanding() metadata shape and writes nothing
  const mutations: MutationRecord[] = [];
  const sourceClient = createMockClient(
    "source",
    {
      shipping_tariffs: [{ wilaya_code: 16, home_fee: 400, desk_fee: 250, active: true }],
      site_settings: [{ id: "1", store_name: "SPEAR DZ", integrations: {} }],
    },
    mutations,
  );
  const targetClient = createMockClient("target", {}, mutations);

  const dryResult = await runMigration({
    sourceClient,
    targetClient,
    env: { SETTINGS_ID: "1" } as unknown as NodeJS.ProcessEnv,
    dryRun: true,
    skipOrders: true,
    rootDir: path.resolve(__dirname, "../.."),
    log: () => undefined,
    warn: () => undefined,
  });

  verify(mutations.length === 0, `Migration --dry-run performed 0 writes (observed: ${mutations.length})`);
  verify(dryResult.catalogPayloads.length === 3, "Migration --dry-run computed 3 catalog payloads");

  const expectedMetaOrder = [
    { slug: "pack_hightech_5in1", sortOrder: 1, boxCount: 5, highlightCount: 5, crossSellSlug: "pack_sound_4in1" },
    { slug: "pack_sound_4in1", sortOrder: 2, boxCount: 4, highlightCount: 4, crossSellSlug: "pack_hightech_5in1" },
    { slug: "speaker_mic_bs232", sortOrder: 3, boxCount: 1, highlightCount: 4, crossSellSlug: "pack_sound_4in1" },
  ];

  for (const exp of expectedMetaOrder) {
    const entry = dryResult.catalogPayloads.find((p: { slug: string }) => p.slug === exp.slug);
    assert.ok(entry, `Missing payload for ${exp.slug}`);
    const meta = entry.metadata as Record<string, unknown>;
    const landing = meta.landing as Record<string, unknown>;

    verify(
      Array.isArray(meta.images) &&
        meta.images.length > 0 &&
        typeof meta.subtitle === "string" &&
        meta.subtitle.length > 0 &&
        meta.sortOrder === exp.sortOrder &&
        !("highlights" in meta) &&
        !("store" in meta),
      `${exp.slug}: metadata has images, subtitle, sortOrder=${exp.sortOrder}, and no highlights/store`,
    );
    verify(
      typeof landing.badgeAr === "string" &&
        Array.isArray(landing.highlightsAr) &&
        landing.highlightsAr.length === exp.highlightCount &&
        Array.isArray(landing.boxItems) &&
        landing.boxItems.length === exp.boxCount &&
        landing.crossSellSlug === exp.crossSellSlug,
      `${exp.slug}: metadata.landing matches buildLanding() shape (boxItems=${exp.boxCount}, highlightsAr=${exp.highlightCount}, crossSellSlug=${exp.crossSellSlug})`,
    );
  }

  console.log(`\nALL ${passed} TESTS PASSED.`);
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
