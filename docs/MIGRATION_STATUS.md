# SPEAR DZ (`Spear-DZ-v2`) — Migration Status & Schema Audit

> Updated after the `speardz-v2` schema and data migration (orders excluded). Contains no secret values or customer PII.

---

## 1. Supabase Projects & Backup

- **TARGET Supabase Project (`speardz-v2`):**
  - **Ref:** `tpngekdhrgfbgtsemtzu`
  - **Project Name:** `speardz-v2`
  - **Region:** `eu-west-1`
  - **Status:** Schema applied (48 base tables, 55 RLS policies, 0 unexpected catalog diffs vs SOURCE) and non-order data migrated & verified (`docs/MIGRATION_VERIFICATION.md`).
- **SOURCE Supabase Project (read-only legacy):**
  - **Ref:** `whicjuopxnwhoxqgkrnf` (`spear-dz`, `eu-central-1`) — untouched (read-only).
- **SOURCE Backup Manifest (gitignored):** `backups/source-2026-12-19_17-45-28/manifest.json` (all 27 SOURCE base tables exported with SHA-256 hashes; `pg_dump` skipped because `pg_dump` is not installed locally).
- **Verification Report:** `docs/MIGRATION_VERIFICATION.md`
- **Env Variables Used (`src/lib/db/supabase.ts` / `scripts/migrate-speardz-data.mjs`):** `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TARGET_SUPABASE_URL`, `TARGET_SUPABASE_SERVICE_ROLE_KEY`, `SETTINGS_ID` (values omitted).

---

## 2. Migrations Applied to TARGET (`tpngekdhrgfbgtsemtzu`)

Applied in order to `tpngekdhrgfbgtsemtzu`:

1. `supabase/migrations/20261219_000000_legacy_baseline_snapshot.sql` *(programmatic snapshot of the 27 SOURCE tables, constraints, indexes, function, trigger)*
2. `supabase/migrations/20261217_speardz_orvastore_full_bridge.sql` *(authoritative v2 non-destructive bridge — 21 new tables, 138 additive columns, triggers, functions, RLS)*
3. `supabase/migrations/20261219_000001_legacy_policies_grants.sql` *(30 legacy RLS policies + `REVOKE ALL` on `contact_messages` and `storefront_config` for `anon, authenticated`)*

### Legacy / Historical Migration Files (Not Applied Separately — Superseded by Snapshot + Bridge)

- `migrations/20261107_000001_initial_schema.sql`
- `migrations/20261108_000002_v2_1_deliveries_and_conversions.sql`
- `migrations/20261109_emergency_containment.sql`
- `migrations/20261110_durable_delivery_reconciliation.sql`
- `migrations/20261111_000001_consolidated_clean_rebuild.sql`
- `migrations/20261121_000001_category_hierarchy.sql`
- `migrations/20261203_000001_meta_capi_outbox_and_telemetry.sql`
- `migrations/20261215_000001_orders_fbc_column.sql`

*(Data migration script `scripts/migrate-speardz-data.mjs` now supports `--dry-run`, `--skip-orders` (default ON), explicit `SETTINGS_ID`, and a hard guard preventing writes to SOURCE `whicjuopxnwhoxqgkrnf`. Verified with `tests/migrations/migrate-speardz-dry-run.test.ts`.)*

---

## 3. Known Schema Gaps (Live Audit vs. Code & Migrations)

### Missing Tables (Defined in Migrations, Absent in `whicjuopxnwhoxqgkrnf`)
- **21 migration tables missing:**
  `ai_uploaded_files`, `categories`, `cod_reconciliations`, `collections`, `confirmation_members`, `confirmation_messages`, `confirmation_outcomes`, `confirmation_phone_reveals`, `confirmation_session_revocations`, `courier_wilaya_coverage`, `customer_risk_profiles`, `deliveries`, `delivery_fees`, `delivery_validation_reconciliations`, `meta_conversion_events`, `product_campaign_links`, `product_collections`, `product_media`, `product_private`, `product_requests`, `variants`
- **7 TikTok tables referenced in `src/` (absent from both live DB and migrations):**
  `tiktok_ad_accounts`, `tiktok_connections`, `tiktok_conversion_events`, `tiktok_form_product_mappings`, `tiktok_forms`, `tiktok_leads`, `tiktok_sync_logs`

### Missing Views, Functions & Triggers
- **Views (1):** `public_site_settings`
- **Functions (2):** `assign_product_categories(p_assignments JSONB)`, `sync_orders_dual_columns()`
- **Triggers (1):** `trg_sync_orders_dual_columns` (on `public.orders`)

### Legacy Objects Present in `whicjuopxnwhoxqgkrnf` (Not Defined in Migrations)
- **Tables (17):** `abandoned_orders`, `ad_spend_snapshots`, `confirmation_team`, `contact_messages`, `courier_api_logs`, `courier_stop_desks`, `courier_tracking_events`, `inventory`, `order_status_history`, `rate_limits`, `reconciliation_imports`, `reconciliation_rows`, `risk_events`, `shipping_tariffs`, `storefront_config`, `team_chat_messages`, `watchlist`
- **Functions (1):** `touch_storefront_config`
- **Triggers (1):** `storefront_config_touch`

### Missing Columns on Live `public.orders`
- **Referenced by `src/lib/reports/load-order-money.ts:16–38` (`ORDER_COLUMNS`):** `order_number`, `courier_status`, `total`, `total_payable`, `wilaya_name`, `wilaya_code`, `courier_id`, `redex_tracking_id`
- **Referenced by `src/lib/team/confirmation-team.ts`:** `customer_phone`, `subtotal`, `delivery_fee`, `total`
- **Written by `src/app/actions/checkout.ts:770–896` (27 missing columns):** `order_number`, `idempotency_key`, `payload_hash`, `customer_name`, `customer_phone`, `delivery_wilaya`, `wilaya_code`, `wilaya_name`, `commune_name`, `delivery_commune`, `delivery_address`, `delivery_method`, `product_title`, `subtotal`, `delivery_fee`, `total`, `total_payable`, `fbclid`, `redex_tracking_id`, `fbc`, `fbp`, `client_user_agent`, `event_source_url`, `wilaya_delivery_rate`, `behavioral_signals`, `ttclid`, `ttp`

---

## 4. Known Silent Fallbacks & Legacy Compatibility Paths

| File & Line(s) | Fallback Behavior |
| --- | --- |
| `src/lib/telegram/pending-reminder-runner.ts:149–158` | `loadOutcomes()` silently returns an empty `Map` on `42P01` (missing `confirmation_outcomes`) or thrown errors — no log/error, causing all pending orders to appear as `بلا حالة واضحة`. |
| `src/app/actions/checkout.ts:909–968, 1022–1070` | 5-stage `42703`/`PGRST204` retry cascade stripping missing columns until falling back to `legacyCore` + `metadata` (22 columns matching legacy `public.orders`). |
| `src/lib/reports/load-order-money.ts:107–111` | `select(ORDER_COLUMNS)` fails on missing columns and silently falls back to `select("*")`, mapping legacy and v2 names in `mapRawOrderToReportOrder()` (L68–91). |
| `src/lib/team/confirmation-team.ts` (`loadAllRawOrders`, `persistOrderPatch`) | Uses `select("*")`, retries writes with `corePatch` on column errors, and falls back to in-memory `memState` / JSON fallback orders when DB tables fail in dev. |
| `src/app/api/delivery/route.ts:321, 470, 651, 1051, 3186` | Uses `select("*")`, `bestEffortPatchOrderExtra()`, and ignores `"does not exist\|schema cache\|could not find"` errors on secondary tables (L651). |
| `src/lib/catalog/server.ts:275, 299, 335, 650` | Uses `select("*")` and catches `42703`/`PGRST204` for missing `is_spam`/`store_id`. |
| `src/lib/categories/server.ts:91–94` | Catches `42703`/`PGRST204` missing-column errors. |
| `src/lib/conversion/abandoned-orders.ts:91` | Catches `"does not exist\|Could not find the table"` and falls back. |
| `src/lib/auth/admin-auth.ts:260, 331` & `src/lib/auth/staff-auth.ts:226, 250` | Ignore `"does not exist"` on revocation tables and fall back to in-memory revocation sets. |
| `src/lib/settings/server.ts:886–900, 1884–1887` | Retries `site_settings` writes with `legacyColumns` / `legacyPatch` on missing columns. |
