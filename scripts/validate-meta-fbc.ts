/**
 * Read-only structural validator for stored Meta CAPI `fbc` values (Payload Helper check).
 * Prints structural metrics only — NEVER prints raw `fbc`/`fbclid` values or customer PII.
 *
 * Run: npx tsx scripts/validate-meta-fbc.ts
 */

import fs from "node:fs";
import path from "node:path";

import { validateMetaFbcPayload } from "../src/lib/integrations/meta/hashing";

function loadEnvIfMissing(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvIfMissing(path.resolve(process.cwd(), ".env.local"));
  loadEnvIfMissing("e:/Websites On Line/Spear-DZ-v2/.env.local");

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (!supabaseUrl.includes("tpngekdhrgfbgtsemtzu")) {
    throw new Error("ABORT: SUPABASE_URL must point to target project ref tpngekdhrgfbgtsemtzu");
  }
  if (!serviceKey) {
    throw new Error("ABORT: SUPABASE_SERVICE_ROLE_KEY is missing");
  }

  const endpoint = `${supabaseUrl}/rest/v1/meta_conversion_events?select=event_id,event_name,created_at,status,user_data&order=created_at.desc&limit=50`;
  const res = await fetch(endpoint, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Supabase REST read failed: HTTP ${res.status}`);
  }

  const rows = (await res.json()) as Array<{
    event_id: string;
    event_name: string;
    created_at: string;
    status: string;
    user_data?: Record<string, unknown> | null;
  }>;

  const withFbc = rows
    .filter((row) => row.user_data && typeof row.user_data.fbc === "string")
    .slice(0, 20);

  let validCount = 0;
  let invalidCount = 0;

  const report = withFbc.map((row) => {
    const rawFbc = String(row.user_data?.fbc ?? "");
    const check = validateMetaFbcPayload(rawFbc);
    const parts = rawFbc.split(".");
    const clickPart = parts.length >= 4 ? parts.slice(3).join(".") : "";
    const hasMixedCase = /[a-z]/.test(clickPart) && /[A-Z]/.test(clickPart);

    if (check.ok) validCount += 1;
    else invalidCount += 1;

    return {
      event_id: row.event_id,
      event_name: row.event_name,
      status: row.status,
      valid: check.ok,
      reason: check.ok ? null : check.reason,
      subdomain_index: parts[1] ?? null,
      ts_digits: parts[2]?.length ?? 0,
      fbclid_len: clickPart.length,
      has_mixed_case: hasMixedCase,
    };
  });

  console.log(
    JSON.stringify(
      {
        checked_rows: report.length,
        valid_count: validCount,
        invalid_count: invalidCount,
        rows: report,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error("[validate-meta-fbc FAILED]:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
