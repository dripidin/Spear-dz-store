import { parseCliFlags, runMigration } from "../../scripts/migrate-speardz-data.mjs";
import assert from "node:assert/strict";
import path from "node:path";

type MutationRecord = {
  client: "source" | "target";
  tableOrBucket: string;
  op: "insert" | "update" | "upsert" | "delete" | "upload";
};

function createMockSupabaseClient(
  label: "source" | "target",
  fixtures: Record<string, unknown[]>,
  mutations: MutationRecord[],
  reads: string[],
) {
  const buildQuery = (table: string) => {
    const rows = fixtures[table] ?? [];
    const chain = {
      select() {
        reads.push(`${label}:${table}:select`);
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
  console.log("── Migration Script Dry-Run & site_settings Unit Tests ──");
  let passed = 0;
  function verify(cond: boolean, label: string) {
    assert.ok(cond, label);
    passed += 1;
    console.log(`  [PASS] ${String(passed).padStart(2, "0")}: ${label}`);
  }

  // 1. CLI flag parsing defaults & overrides
  const defaultFlags = parseCliFlags([]);
  verify(defaultFlags.dryRun === false && defaultFlags.skipOrders === true, "Defaults: dryRun=false, skipOrders=true");

  const dryRunFlags = parseCliFlags(["--dry-run"]);
  verify(dryRunFlags.dryRun === true && dryRunFlags.skipOrders === true, "--dry-run keeps --skip-orders ON by default");

  const includeOrdersFlags = parseCliFlags(["--dry-run", "--no-skip-orders"]);
  verify(
    includeOrdersFlags.dryRun === true && includeOrdersFlags.skipOrders === false,
    "--no-skip-orders opts into order backfill",
  );

  // 2. Fixture dry-run: zero mutations, target untouched, stale default row skipped, encrypted cols preserved verbatim
  const fixtureMetaCipher = "v1:AAAA:BBBB:CCCC_META_CIPHER";
  const fixtureTgCipher = "enc:v1:DDDD:EEEE:FFFF_TG_CIPHER";
  const fixtureGeminiCipher = "enc:v1:1111:2222:3333_GEM_CIPHER";
  const secretCourierKey = "SUPER_SECRET_COURIER_KEY_DO_NOT_LOG";
  const secretMetaKey = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

  const fixtures = {
    shipping_tariffs: [
      { wilaya_code: 16, home_fee: 400, desk_fee: 250, active: true },
      { wilaya_code: 31, home_fee: 600, desk_fee: 400, active: true },
    ],
    site_settings: [
      {
        id: "default",
        store_name: "STALE DEFAULT",
        integrations: {},
      },
      {
        id: "1",
        store_name: "SPEAR DZ",
        brand_name: "SPEAR DZ",
        default_courier: "redex",
        meta_pixel_id: "1865890014396791",
        meta_capi_token_encrypted: fixtureMetaCipher,
        telegram_bot_token_encrypted: fixtureTgCipher,
        gemini_api_key_encrypted: fixtureGeminiCipher,
        integrations: { courier: { active_provider: "redex" } },
      },
    ],
    orders: [
      { id: "ord-1", order_id: "SPDZ-001", phone: "0550000001", total_price: 5000 },
      { id: "ord-2", order_id: "SPDZ-002", phone: "0550000002", total_price: 6000 },
    ],
  };

  const mutations: MutationRecord[] = [];
  const reads: string[] = [];
  const logs: string[] = [];
  const warnings: string[] = [];

  const sourceClient = createMockSupabaseClient("source", fixtures, mutations, reads);
  const targetClient = createMockSupabaseClient("target", {}, mutations, reads);

  const result = await runMigration({
    sourceClient,
    targetClient,
    env: {
      SETTINGS_ID: "1",
      COURIER_ENCRYPTION_KEY: secretCourierKey,
      META_TOKEN_ENCRYPTION_KEY: secretMetaKey,
    } as unknown as NodeJS.ProcessEnv,
    dryRun: true,
    skipOrders: true,
    rootDir: path.resolve(__dirname, "../.."),
    log: (msg: string) => logs.push(msg),
    warn: (msg: string) => warnings.push(msg),
  });

  verify(mutations.length === 0, `Zero mutation calls in --dry-run (observed: ${mutations.length})`);
  verify(
    reads.every((r) => !r.startsWith("target:")),
    "Target client is never touched in --dry-run",
  );
  verify(
    !reads.includes("source:orders:select") && result.counts.orders === 0 && result.counts.order_items === 0,
    "orders and order_items are skipped when --skip-orders is ON",
  );
  verify(result.counts.delivery_fees === 2, "Computed delivery_fees count matches shipping_tariffs fixture (2)");
  verify(result.counts.categories === 2 && result.counts.products === 3, "Computed categories (2) and products (3)");
  verify(result.counts.site_settings === 1, "Computed site_settings write count is 1 (only id='1')");
  verify(
    logs.some((l) => l.includes("skipped: stale default row")),
    'Logged "skipped: stale default row" for source row id="default"',
  );
  verify(
    result.settingsPayload?.id === "1" &&
      result.settingsPayload?.meta_capi_token_encrypted === fixtureMetaCipher &&
      result.settingsPayload?.telegram_bot_token_encrypted === fixtureTgCipher &&
      result.settingsPayload?.gemini_api_key_encrypted === fixtureGeminiCipher,
    "Encrypted columns copied as-is without decrypting or re-encrypting",
  );
  verify(
    result.envPresence.COURIER_ENCRYPTION_KEY === true && result.envPresence.META_TOKEN_ENCRYPTION_KEY === true,
    "Reported presence of COURIER_ENCRYPTION_KEY and META_TOKEN_ENCRYPTION_KEY",
  );
  const allOutput = [...logs, ...warnings].join("\n");
  verify(
    !allOutput.includes(secretCourierKey) && !allOutput.includes(secretMetaKey),
    "Encryption key values are never printed in logs",
  );

  // 3. Unset SETTINGS_ID must fail cleanly with a clear error message and zero mutations
  const mutationsMissingId: MutationRecord[] = [];
  const readsMissingId: string[] = [];
  const sourceClient2 = createMockSupabaseClient("source", fixtures, mutationsMissingId, readsMissingId);
  const targetClient2 = createMockSupabaseClient("target", {}, mutationsMissingId, readsMissingId);

  let missingIdError = "";
  try {
    await runMigration({
      sourceClient: sourceClient2,
      targetClient: targetClient2,
      env: {} as unknown as NodeJS.ProcessEnv,
      dryRun: true,
      skipOrders: true,
      rootDir: path.resolve(__dirname, "../.."),
      log: () => undefined,
      warn: () => undefined,
    });
  } catch (err) {
    missingIdError = err instanceof Error ? err.message : String(err);
  }

  verify(
    missingIdError.includes("SETTINGS_ID") && mutationsMissingId.length === 0,
    "Unset SETTINGS_ID throws clear error and performs zero mutations",
  );

  console.log(`\nALL ${passed} TESTS PASSED.`);
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
