# SPEAR DZ v2 — Data Migration Verification Report

- **Date:** 2026-12-19
- **SOURCE (read-only):** `whicjuopxnwhoxqgkrnf` (`spear-dz`, `eu-central-1`)
- **TARGET:** `tpngekdhrgfbgtsemtzu` (`speardz-v2`, `eu-west-1`)
- **Command Executed:** `SETTINGS_ID=1 node scripts/migrate-speardz-data.mjs --skip-orders` (exit code `0`)
- **Backup Manifest:** `backups/source-2026-12-19_17-45-28/manifest.json` (gitignored, 27 SOURCE tables)

---

## 1. Per-Table Row Count Comparison (SOURCE vs TARGET)

### Migrated & Seeded Tables
| Table | SOURCE Rows | TARGET Rows | Notes |
| --- | ---: | ---: | --- |
| `categories` | *(bridge table)* | `2` | Seeded (`tech-bundles`, `audio-accessories`) |
| `products` | `4` | `3` | 3 active offers migrated; 1 duplicate legacy slug (`pack-high-tech-5-en-1`) excluded |
| `product_private` | *(bridge table)* | `3` | Confidential COGS linked 1:1 to the 3 products (values not printed) |
| `product_media` | *(bridge table)* | `12` | `7 + 4 + 1` gallery/cover rows pointing to TARGET Storage |
| `variants` | *(bridge table)* | `3` | `1 + 1 + 1` default variants |
| `delivery_fees` | *(bridge table)* | `69` | Migrated 1:1 from SOURCE `shipping_tariffs` (69 rows, `service_type = 'ecotrack'`) |
| `site_settings` | `2` | `1` | Copied `id = "1"` as-is (`SETTINGS_ID=1`); skipped stale `id = "default"` row |
| `courier_configurations` | `0` | `3` | Configured `redex`, `yalidine`, `zrexpress` with Algiers (`16`) origin hub |

### Explicitly Excluded Tables (`--skip-orders`)
| Table | SOURCE Rows | TARGET Rows | Notes |
| --- | ---: | ---: | --- |
| `orders` | `305` | `0` | Excluded by requirement (test samples) |
| `order_items` | `305` | `0` | Excluded by requirement (test samples) |
| `customers` | `0` | `0` | Excluded (order-derived backfill skipped) |

### Legacy SOURCE Tables Not Copied by `migrate-speardz-data.mjs`
All rows are preserved in `backups/source-2026-12-19_17-45-28/` if needed later:
| Table | SOURCE Rows | TARGET Rows | Notes |
| --- | ---: | ---: | --- |
| `shipping_tariffs` | `69` | `0` | Superseded by `delivery_fees` (`69` rows) |
| `audit_logs` | `129` | `0` | Legacy operational log (not migrated by script) |
| `risk_events` | `13` | `0` | Legacy risk log tied to test orders |
| `inventory` | `3` | `0` | Legacy stock table (stock stored on `products`/`variants` in v2) |
| `courier_api_logs` | `2` | `0` | Legacy courier debug log |
| `courier_stop_desks` | `2` | `0` | Legacy cached stop-desks (re-synced via courier API) |
| `storefront_config` | `1` | `0` | Legacy storefront config (not migrated by script) |

All remaining `30` tables in `public` have `0` rows on both SOURCE (or are new bridge tables) and TARGET.

---

## 2. End-to-End Product Spot Check (3 / 3 Products)

Queried directly from TARGET (`tpngekdhrgfbgtsemtzu`). COGS values are omitted; only row counts are reported.

| SKU | Slug | Status | Active | Category Slug | Category Linked | `variants` | `product_media` | `product_private` |
| --- | --- | --- | :---: | --- | :---: | ---: | ---: | ---: |
| `SPDZ-PACK1` | `pack_hightech_5in1` | `PUBLISHED` | `true` | `tech-bundles` | `true` | `1` | `7` | `1` |
| `SPDZ-PACK2` | `pack_sound_4in1` | `PUBLISHED` | `true` | `audio-accessories` | `true` | `1` | `4` | `1` |
| `SPDZ-PACK3` | `speaker_mic_bs232` | `PUBLISHED` | `true` | `audio-accessories` | `true` | `1` | `1` | `1` |

---

## 3. `site_settings` Verification (Presence Only)

| `id` | `store_name` | `brand_name` | `default_courier` | `integrations` | `meta_pixel_id` | `meta_capi_token_encrypted` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `1` | present | present | present | present | empty (matches SOURCE) | empty (matches SOURCE) |

---

## 4. Storage Verification (`product-images` Bucket on TARGET)

- **Objects present in TARGET `storage.objects` (`bucket_id = 'product-images'`):** `11`
  - `branding/spear-favicon.png`
  - `branding/spear-hero-16-9.jpg`
  - `products/spear-cable-3in1.jpg`
  - `products/spear-charger-25w.jpg`
  - `products/spear-headphones-p9.jpg`
  - `products/spear-pack1-closeup.jpg`
  - `products/spear-pack1-main.jpg`
  - `products/spear-pack2-sound.jpg`
  - `products/spear-pack3-speaker-mic.jpg`
  - `products/spear-powerbank-hoco.jpg`
  - `products/spear-smartphone-buzz7.jpg`
- **Cross-check against `public.product_media`:** All `12 / 12` `product_media.url` rows point to `https://tpngekdhrgfbgtsemtzu.supabase.co/storage/v1/object/public/product-images/...` and **every referenced object exists** in TARGET's `product-images` bucket (`0` missing objects).
