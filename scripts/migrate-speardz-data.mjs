/**
 * SPEAR DZ v2 — Non-Destructive Original Data Migration & Backfill Script
 *
 * Flags:
 *   --dry-run          Read source data, compute rows that would be written, print per-table
 *                      counts & summary, and perform ZERO writes (including Storage uploads
 *                      and target pre-flight checks). Exits 0 without touching the target.
 *   --skip-orders      Default ON. Skips orders, order_items, and order-derived customer backfill.
 *   --no-skip-orders   Opt in to backfilling orders and customers.
 *
 * Required environment variables for site_settings writes:
 *   SETTINGS_ID        Target site_settings.id (no default; exits if unset when site_settings would be written).
 */

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function parseCliFlags(argv = process.argv.slice(2)) {
  const dryRun = argv.includes("--dry-run");
  let skipOrders = true;
  if (argv.includes("--no-skip-orders") || argv.includes("--include-orders")) {
    skipOrders = false;
  }
  if (argv.includes("--skip-orders")) {
    skipOrders = true;
  }
  return { dryRun, skipOrders };
}

function encryptCourierSecret(plain, env = process.env) {
  const clean = String(plain || "").trim();
  if (!clean) return null;
  if (clean.startsWith("enc:v1:")) return clean;
  const secretSource = (
    env.COURIER_ENCRYPTION_KEY ||
    env.ADMIN_JWT_SECRET ||
    env.ADMIN_PASSWORD ||
    "orva-default-local-courier-secret-v1"
  ).trim();
  const key = crypto.createHash("sha256").update(secretSource).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

function extractWilayaCode(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= 69) return raw;
  const str = String(raw).trim();
  const m = str.match(/^(\d{1,2})\b/) || str.match(/\b(\d{1,2})\b/);
  if (m) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 69) return n;
  }
  return null;
}

function inferPackId(order) {
  const existing = String(order.pack_id || "").trim();
  if (existing) return existing;
  const name = String(order.product_name || order.product_title || "").toLowerCase();
  if (name.includes("sound") || name.includes("4 en 1") || name.includes("4 في 1") || name.includes("pack 2")) {
    return "pack_sound_4in1";
  }
  if (name.includes("bs-232") || name.includes("bs232") || name.includes("speaker") || name.includes("مكبر")) {
    return "speaker_mic_bs232";
  }
  return "pack_hightech_5in1";
}

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("213") && digits.length >= 12) return `0${digits.slice(3, 12)}`;
  if (digits.length === 9 && /^[567]/.test(digits)) return `0${digits}`;
  return digits.slice(0, 15);
}

const LOCAL_MEDIA_FILES = [
  { local: "public/images/products/pack.jpg", remote: "products/spear-pack1-main.jpg" },
  { local: "public/images/products/Smartphone.jpg", remote: "products/spear-smartphone-buzz7.jpg" },
  { local: "public/images/products/Headphones.jpg", remote: "products/spear-headphones-p9.jpg" },
  { local: "public/images/products/Power bank.jpg", remote: "products/spear-powerbank-hoco.jpg" },
  { local: "public/images/products/Charger.jpg", remote: "products/spear-charger-25w.jpg" },
  { local: "public/images/products/Cable.jpg", remote: "products/spear-cable-3in1.jpg" },
  {
    local: "public/images/bundle/Close_up_product_angle_display_2K_20261013015650.jpg",
    remote: "products/spear-pack1-closeup.jpg",
  },
  { local: "public/images/pack-2.jpg", remote: "products/spear-pack2-sound.jpg" },
  { local: "public/images/speaker-mic.jpg", remote: "products/spear-pack3-speaker-mic.jpg" },
  { local: "public/images/last-frame-16-9.jpg", remote: "branding/spear-hero-16-9.jpg" },
  { local: "public/favicon.png", remote: "branding/spear-favicon.png" },
];

async function checkSchemaReady(targetClient) {
  const checks = [
    ["categories", "id,slug"],
    ["product_private", "product_id,purchase_cost"],
    ["product_media", "id,product_id,url,role"],
    ["delivery_fees", "wilaya_id,service_type,tarif_domicile"],
    ["meta_conversion_events", "id,event_name,status"],
    ["customer_risk_profiles", "id,phone_normalized,trust_status"],
    ["orders", "id,order_id,order_number,wilaya_code,origin_hub,fbc"],
    ["products", "id,slug,sku,status,category_id"],
    ["site_settings", "id,brand_name,origin_hub_wilaya_name"],
  ];

  const missing = [];
  for (const [table, cols] of checks) {
    const { error } = await targetClient.from(table).select(cols).limit(1);
    if (error) {
      missing.push(`${table} (${error.code || "ERR"}: ${error.message})`);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `[SCHEMA_NOT_READY] Execute supabase/migrations/20261217_speardz_orvastore_full_bridge.sql in Supabase SQL Editor first.\n  - ${missing.join("\n  - ")}`,
    );
  }
}

async function uploadLocalImages({ targetClient, rootDir, dryRun, log, warn }) {
  const uploadedUrls = new Map();
  let uploadCount = 0;

  for (const item of LOCAL_MEDIA_FILES) {
    const abs = path.join(rootDir, item.local);
    const localUrl = `/${item.local.replace(/^public\//, "")}`;
    if (!fs.existsSync(abs)) {
      uploadedUrls.set(localUrl, localUrl);
      continue;
    }

    uploadCount += 1;
    if (dryRun) {
      uploadedUrls.set(localUrl, localUrl);
      continue;
    }

    const buf = fs.readFileSync(abs);
    const ext = path.extname(abs).toLowerCase();
    const contentType = ext === ".png" ? "image/png" : "image/jpeg";
    const { error } = await targetClient.storage.from("product-images").upload(item.remote, buf, {
      contentType,
      upsert: true,
    });
    if (error) {
      warn(`[storage] Warning uploading ${item.remote}: ${error.message} — using local ${localUrl}`);
      uploadedUrls.set(localUrl, localUrl);
    } else {
      const { data: pub } = targetClient.storage.from("product-images").getPublicUrl(item.remote);
      uploadedUrls.set(localUrl, pub?.publicUrl || localUrl);
    }
  }

  log(
    dryRun
      ? `[1/5] [DRY-RUN] Would upload ${uploadCount} original Spear-dz media files to storage bucket 'product-images'.`
      : `[1/5] Uploaded/verified ${uploadCount} original Spear-dz media files.`,
  );
  return { urlMap: uploadedUrls, uploadCount };
}

function buildCatalogData(urlMap, catBySlug) {
  const img = (p) => urlMap.get(p) || p;
  return [
    {
      slug: "pack_hightech_5in1",
      sku: "SPDZ-PACK1",
      name: "عرض النخبة 5 في 1 (PACK HIGH-TECH 5 EN 1)",
      name_fr: "PACK HIGH-TECH 5 EN 1 (Offre Élite)",
      short_description:
        "هاتف Buzz Prime+ 7 (128GB / 10GB RAM) + سماعات P9 + باور بانك 10000mAh + شاحن 25W + كابل 3 في 1",
      description:
        "باقة التكنولوجيا الكاملة من SPEAR DZ: هاتف ذكي Buzz Prime+ 7 مع 4 ملحقات أصلية جاهزة للاستخدام مع ضمان وتوصيل لـ 69 ولاية والدفع عند الاستلام.",
      category_id: catBySlug.get("tech-bundles") || null,
      base_price: 20400,
      original_price: 24900,
      compare_price: 24900,
      cost_price: 17800,
      savings: 4500,
      currency: "DZD",
      status: "PUBLISHED",
      active: true,
      is_bundle: true,
      is_featured: true,
      stock_quantity: 50,
      galleryUrls: [
        img("/images/products/pack.jpg"),
        img("/images/products/Smartphone.jpg"),
        img("/images/products/Headphones.jpg"),
        img("/images/products/Power bank.jpg"),
        img("/images/products/Charger.jpg"),
        img("/images/products/Cable.jpg"),
        img("/images/bundle/Close_up_product_angle_display_2K_20261013015650.jpg"),
      ],
      variants: [{ label: "الباقة الكاملة (Standard)", sku: "SPDZ-PACK1-STD", price_override: null, stock: 50 }],
    },
    {
      slug: "pack_sound_4in1",
      sku: "SPDZ-PACK2",
      name: "عرض الصوت والطاقة 4 في 1 (PACK SOUND & POWER)",
      name_fr: "PACK SOUND & POWER 4 EN 1",
      short_description: "مكبر صوت Honba BS-232 مع ميكروفون + سماعات P9 + باور بانك HOCO 10000mAh + كابل 3 في 1",
      description:
        "باقة الصوتيات والطاقة المتكاملة من SPEAR DZ بصوت نقي وبطارية متنقلة عالية السعة وتوصيل لجميع الولايات.",
      category_id: catBySlug.get("audio-accessories") || null,
      base_price: 6600,
      original_price: 10500,
      compare_price: 10500,
      cost_price: 4900,
      savings: 3900,
      currency: "DZD",
      status: "PUBLISHED",
      active: true,
      is_bundle: true,
      is_featured: true,
      stock_quantity: 50,
      galleryUrls: [
        img("/images/pack-2.jpg"),
        img("/images/products/Headphones.jpg"),
        img("/images/products/Power bank.jpg"),
        img("/images/products/Cable.jpg"),
      ],
      variants: [{ label: "باقة الصوت والطاقة 4 في 1", sku: "SPDZ-PACK2-STD", price_override: null, stock: 50 }],
    },
    {
      slug: "speaker_mic_bs232",
      sku: "SPDZ-PACK3",
      name: "مكبر صوت بلوتوث BS-232A مع ميكروفون كاريوكي",
      name_fr: "Enceinte Bluetooth BS-232A + Microphone Karaoké",
      short_description: "مكبر صوت مزدوج قوي بإضاءة LED مع ميكروفون كاريوكي سلكي ودعم USB/TF/AUX",
      description: "مكبر الصوت الأصلي Tiba / Honba BS-232A مع ميكروفون كاريوكي مرفق وجودة صوت عالية للرحلات والمنزل.",
      category_id: catBySlug.get("audio-accessories") || null,
      base_price: 5600,
      original_price: 7500,
      compare_price: 7500,
      cost_price: 2900,
      savings: 1900,
      currency: "DZD",
      status: "PUBLISHED",
      active: true,
      is_bundle: false,
      is_featured: true,
      stock_quantity: 50,
      galleryUrls: [img("/images/speaker-mic.jpg")],
      variants: [{ label: "BS-232A + ميكروفون كاريوكي", sku: "SPDZ-PACK3-STD", price_override: null, stock: 50 }],
    },
  ];
}

async function seedCategoriesAndProducts({ targetClient, urlMap, dryRun, log }) {
  const categories = [
    {
      name: "باقات التكنولوجيا المتكاملة",
      slug: "tech-bundles",
      description: "باقات الهواتف الذكية والملحقات الأساسية بعروض حصرية في الجزائر",
      icon_name: "package",
      display_order: 1,
      active: true,
    },
    {
      name: "الصوتيات والملحقات الذكية",
      slug: "audio-accessories",
      description: "مكبرات صوت بلوتوث وسماعات ومستلزمات الشحن",
      icon_name: "headphones",
      display_order: 2,
      active: true,
    },
  ];

  let catBySlug = new Map();
  if (!dryRun) {
    const { data: catRows, error: catErr } = await targetClient
      .from("categories")
      .upsert(categories, { onConflict: "slug" })
      .select("id,slug");
    if (catErr) throw new Error(`Categories upsert failed: ${catErr.message}`);
    catBySlug = new Map((catRows || []).map((c) => [c.slug, c.id]));
  }

  const catalog = buildCatalogData(urlMap, catBySlug);
  const mediaTotal = catalog.reduce((sum, item) => sum + item.galleryUrls.length, 0);
  const variantsTotal = catalog.reduce((sum, item) => sum + item.variants.length, 0);

  if (dryRun) {
    log(
      `[2/5] [DRY-RUN] Would upsert ${categories.length} categories, ${catalog.length} products, ${catalog.length} product_private, ${mediaTotal} product_media, ${variantsTotal} variants.`,
    );
    return {
      categories: categories.length,
      products: catalog.length,
      product_private: catalog.length,
      product_media: mediaTotal,
      variants: variantsTotal,
    };
  }

  // Archive duplicate legacy slug if present
  await targetClient
    .from("products")
    .update({ status: "ARCHIVED", active: false, is_featured: false })
    .eq("slug", "pack-high-tech-5-en-1");

  let writtenMedia = 0;
  let writtenVariants = 0;

  for (const item of catalog) {
    const { galleryUrls, variants, ...prodRow } = item;
    const { data: savedProd, error: prodErr } = await targetClient
      .from("products")
      .upsert(
        {
          ...prodRow,
          metadata: { images: galleryUrls, highlights: [item.short_description], store: "spear_dz" },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "slug" },
      )
      .select("id,slug")
      .single();
    if (prodErr || !savedProd) throw new Error(`Product ${item.slug} failed: ${prodErr?.message}`);

    await targetClient.from("product_private").upsert(
      {
        product_id: savedProd.id,
        purchase_cost: item.cost_price,
        marketing_cost_per_order: 0,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "product_id" },
    );

    const { count: mediaCount } = await targetClient
      .from("product_media")
      .select("id", { count: "exact", head: true })
      .eq("product_id", savedProd.id);

    if (!mediaCount || mediaCount === 0) {
      const mediaRows = galleryUrls.map((u, idx) => ({
        product_id: savedProd.id,
        url: u,
        role: idx === 0 ? "COVER" : "GALLERY",
        sort_order: idx,
        alt: item.name,
        is_archived: false,
      }));
      await targetClient.from("product_media").insert(mediaRows);
      writtenMedia += mediaRows.length;
    }

    const { count: varCount } = await targetClient
      .from("variants")
      .select("id", { count: "exact", head: true })
      .eq("product_id", savedProd.id);

    if (!varCount || varCount === 0) {
      const varRows = variants.map((v) => ({
        product_id: savedProd.id,
        label: v.label,
        sku: v.sku,
        price_override: v.price_override,
        stock: v.stock,
        is_available: true,
      }));
      await targetClient.from("variants").insert(varRows);
      writtenVariants += varRows.length;
    }
  }

  log("[2/5] Seeded categories, 3 Spear-dz offers, COGS (product_private), media, and variants.");
  return {
    categories: categories.length,
    products: catalog.length,
    product_private: catalog.length,
    product_media: writtenMedia,
    variants: writtenVariants,
  };
}

async function migrateTariffsToDeliveryFees({ sourceClient, targetClient, dryRun, log }) {
  const { data: tariffs, error } = await sourceClient
    .from("shipping_tariffs")
    .select("wilaya_code,home_fee,desk_fee,active")
    .order("wilaya_code", { ascending: true });
  if (error) throw new Error(`Failed reading shipping_tariffs: ${error.message}`);

  const rows = (tariffs || []).map((t) => ({
    wilaya_id: Number(t.wilaya_code),
    service_type: "ecotrack",
    tarif_domicile: Number(t.home_fee || 0),
    tarif_stopdesk: Number(t.desk_fee || 0),
    tarif_retour: 0,
    tarif_pickup: 0,
    tarif_echange: 0,
    synced_at: new Date().toISOString(),
  }));

  if (dryRun) {
    log(`[3/5] [DRY-RUN] Would upsert ${rows.length} wilaya tariffs from shipping_tariffs -> delivery_fees.`);
    return rows.length;
  }

  if (rows.length > 0) {
    const { error: upErr } = await targetClient
      .from("delivery_fees")
      .upsert(rows, { onConflict: "wilaya_id,service_type" });
    if (upErr) throw new Error(`delivery_fees upsert failed: ${upErr.message}`);
  }
  log(`[3/5] Synced ${rows.length} wilaya tariffs from shipping_tariffs -> delivery_fees.`);
  return rows.length;
}

async function backfillOrdersAndCustomers({ sourceClient, targetClient, dryRun, skipOrders, log, warn }) {
  if (skipOrders) {
    log("[4/5] Skipped orders, order_items, and customers (--skip-orders is ON).");
    return { orders: 0, order_items: 0, customers: 0 };
  }

  let offset = 0;
  const pageSize = 200;
  let totalOrders = 0;
  const customersMap = new Map();

  let hasMore = true;
  while (hasMore) {
    const { data: batch, error } = await sourceClient
      .from("orders")
      .select("*")
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error(`Failed reading orders: ${error.message}`);
    if (!batch || batch.length === 0) {
      hasMore = false;
      break;
    }

    for (const o of batch) {
      totalOrders += 1;
      const cleanPhone = normalizePhone(o.phone || o.customer_phone);
      const wCode = o.wilaya_code ?? extractWilayaCode(o.wilaya || o.wilaya_name);
      const shippingNum = Number(String(o.delivery_fee ?? o.shipping_fee ?? "0").replace(/[^\d.]/g, "")) || 0;
      const totalNum = Number(o.total_price ?? o.total_payable ?? o.total ?? o.price_num ?? 0) || 0;
      const subNum = Number(o.subtotal ?? o.unit_price ?? Math.max(0, totalNum - shippingNum)) || 0;
      const dMethod =
        String(o.delivery_type || o.delivery_method || "")
          .toLowerCase()
          .includes("desk") || String(o.delivery_method || "").toUpperCase() === "STOP_DESK"
          ? "STOP_DESK"
          : "DOMICILE";

      const updatePatch = {
        order_number: o.order_number || o.order_id,
        customer_name: o.customer_name || o.full_name,
        customer_phone: o.customer_phone || o.phone,
        wilaya_code: wCode,
        wilaya_name: o.wilaya_name || o.wilaya,
        commune_name: o.commune_name || o.commune,
        delivery_wilaya: o.delivery_wilaya || o.wilaya || o.wilaya_name,
        delivery_commune: o.delivery_commune || o.commune || o.commune_name,
        delivery_method: dMethod,
        delivery_type: dMethod,
        origin_hub: o.origin_hub || "ALGIERS_16",
        pack_id: inferPackId(o),
        product_title: o.product_title || o.product_name,
        subtotal: subNum,
        delivery_fee: shippingNum,
        total: totalNum,
        total_payable: totalNum,
        store_id: "spear_dz",
        courier_id: String(o.courier_id || o.courier || "manual").toLowerCase(),
        courier_provider: String(o.courier_provider || o.courier || "manual").toUpperCase(),
        redex_tracking_id: o.redex_tracking_id || o.redex_tracking_code || o.tracking_code || null,
      };

      if (!dryRun) {
        const { error: uErr } = await targetClient.from("orders").update(updatePatch).eq("id", o.id);
        if (uErr) {
          warn(`[orders] Backfill warning for ${o.order_id}: ${uErr.message}`);
        }
      }

      if (cleanPhone.length >= 9 && !customersMap.has(cleanPhone)) {
        customersMap.set(cleanPhone, {
          customer_id: `CUST-${cleanPhone}`,
          phone: cleanPhone,
          phone_normalized: cleanPhone,
          name: o.full_name || o.customer_name || "عميل",
          full_name: o.full_name || o.customer_name || "عميل",
          wilaya: o.wilaya || o.wilaya_name || null,
          commune: o.commune || o.commune_name || null,
        });
      }
    }
    offset += batch.length;
    if (batch.length < pageSize) break;
  }

  const customerList = Array.from(customersMap.values());
  if (!dryRun) {
    for (let i = 0; i < customerList.length; i += 100) {
      const slice = customerList.slice(i, i + 100);
      const { error: cErr } = await targetClient.from("customers").upsert(slice, { onConflict: "phone" });
      if (cErr) warn(`[customers] Upsert warning: ${cErr.message}`);
    }
  }

  log(
    dryRun
      ? `[4/5] [DRY-RUN] Would backfill ${totalOrders} orders & upsert ${customerList.length} unique customers.`
      : `[4/5] Backfilled ${totalOrders} orders & upserted ${customerList.length} unique customers.`,
  );
  return { orders: totalOrders, order_items: 0, customers: customerList.length };
}

async function migrateSiteSettingsAndCouriers({ sourceClient, targetClient, env, dryRun, log, warn }) {
  const envPresence = {
    COURIER_ENCRYPTION_KEY: Boolean((env.COURIER_ENCRYPTION_KEY || "").trim()),
    META_TOKEN_ENCRYPTION_KEY: Boolean((env.META_TOKEN_ENCRYPTION_KEY || "").trim()),
  };
  log(
    `[env] Encryption keys presence — COURIER_ENCRYPTION_KEY: ${envPresence.COURIER_ENCRYPTION_KEY ? "present" : "missing"}, META_TOKEN_ENCRYPTION_KEY: ${envPresence.META_TOKEN_ENCRYPTION_KEY ? "present" : "missing"}`,
  );

  const { data: sourceSettingsRows, error: srcErr } = await sourceClient.from("site_settings").select("*");
  if (srcErr) throw new Error(`Failed reading source site_settings: ${srcErr.message}`);

  let selectedSourceRow = null;
  for (const row of sourceSettingsRows || []) {
    const rowId = String(row.id ?? "").trim();
    if (rowId === "default") {
      log("skipped: stale default row");
      continue;
    }
    if (rowId === "1") {
      selectedSourceRow = row;
    }
  }

  const settingsId = (env.SETTINGS_ID || "").trim();
  let settingsPayload = null;
  let siteSettingsCount = 0;

  if (selectedSourceRow) {
    if (!settingsId) {
      throw new Error(
        "[ABORT] SETTINGS_ID environment variable is required when site_settings would be written (no default is set).",
      );
    }

    // Copy source row id = "1" as-is (preserving encrypted columns verbatim without decrypting or re-encrypting)
    settingsPayload = {
      ...selectedSourceRow,
      id: settingsId,
      updated_at: new Date().toISOString(),
    };
    siteSettingsCount = 1;

    if (!dryRun) {
      const { error: setErr } = await targetClient.from("site_settings").upsert(settingsPayload, { onConflict: "id" });
      if (setErr) throw new Error(`site_settings upsert failed: ${setErr.message}`);
    }
  } else {
    warn('[site_settings] No source row with id = "1" found; nothing to write to site_settings.');
  }

  const ecotrackToken = (env.REDEX_API_TOKEN || "").trim();
  const ecotrackBase = (env.REDEX_BASE_URL || "https://redex.ecotrack.dz").trim();

  const couriers = [
    {
      id: "redex",
      name: "EcoTrack (ReDex)",
      name_ar: "إيكوتراك / ريديكس",
      family: "ecotrack",
      base_url: ecotrackBase,
      is_active: Boolean(ecotrackToken),
      is_default: false,
      supports_stop_desk: true,
      api_token: ecotrackToken ? encryptCourierSecret(ecotrackToken, env) : null,
      origin_hub: "16",
      store_identifiers: ["SPDZ", "SPEAR", "ORD-", "PACK"],
    },
    {
      id: "yalidine",
      name: "Yalidine Express",
      name_ar: "ياليدين إكسبرس",
      family: "yalidine",
      base_url: "https://api.yalidine.app",
      is_active: false,
      is_default: false,
      supports_stop_desk: true,
      origin_hub: "16",
      store_identifiers: ["SPDZ", "SPEAR", "ORD-"],
    },
    {
      id: "zrexpress",
      name: "ZR Express (Procolis)",
      name_ar: "زد آر إكسبرس",
      family: "procolis",
      base_url: "https://procolis.com/api_v1",
      is_active: false,
      is_default: false,
      supports_stop_desk: true,
      origin_hub: "16",
      store_identifiers: ["SPDZ", "SPEAR", "ORD-"],
    },
  ];

  if (!dryRun) {
    const { error: cErr } = await targetClient.from("courier_configurations").upsert(couriers, { onConflict: "id" });
    if (cErr) warn(`[couriers] Upsert warning: ${cErr.message}`);
  }

  log(
    dryRun
      ? `[5/5] [DRY-RUN] Would upsert ${siteSettingsCount} site_settings row (id=${settingsId || "unset"}) & ${couriers.length} courier_configurations.`
      : `[5/5] Migrated ${siteSettingsCount} site_settings row (id=${settingsId}) & ${couriers.length} courier_configurations with Algiers ('16') origin hub.`,
  );

  return {
    site_settings: siteSettingsCount,
    courier_configurations: couriers.length,
    envPresence,
    settingsId: settingsId || null,
    settingsPayload,
  };
}

export async function runMigration({
  sourceClient,
  targetClient,
  env = process.env,
  dryRun = false,
  skipOrders = true,
  rootDir = process.cwd(),
  log = console.log,
  warn = console.warn,
}) {
  log(`── SPEAR DZ v2 Migration & Data Backfill (${dryRun ? "DRY-RUN" : "LIVE"}, skipOrders=${skipOrders}) ──`);

  if (!dryRun) {
    await checkSchemaReady(targetClient);
  } else {
    log("[pre-flight] [DRY-RUN] Skipping target schema check (target is not touched in dry-run mode).");
  }

  const { urlMap, uploadCount } = await uploadLocalImages({ targetClient, rootDir, dryRun, log, warn });
  const catalogCounts = await seedCategoriesAndProducts({ targetClient, urlMap, dryRun, log });
  const deliveryFeesCount = await migrateTariffsToDeliveryFees({ sourceClient, targetClient, dryRun, log });
  const orderCounts = await backfillOrdersAndCustomers({
    sourceClient,
    targetClient,
    dryRun,
    skipOrders,
    log,
    warn,
  });
  const settingsResult = await migrateSiteSettingsAndCouriers({
    sourceClient,
    targetClient,
    env,
    dryRun,
    log,
    warn,
  });

  const counts = {
    storage_uploads: uploadCount,
    categories: catalogCounts.categories,
    products: catalogCounts.products,
    product_private: catalogCounts.product_private,
    product_media: catalogCounts.product_media,
    variants: catalogCounts.variants,
    delivery_fees: deliveryFeesCount,
    orders: orderCounts.orders,
    order_items: orderCounts.order_items,
    customers: orderCounts.customers,
    site_settings: settingsResult.site_settings,
    courier_configurations: settingsResult.courier_configurations,
  };

  log("── PER-TABLE SUMMARY ──");
  for (const [table, count] of Object.entries(counts)) {
    log(`  ${table}: ${count}`);
  }
  log(dryRun ? "── DRY-RUN COMPLETE (ZERO WRITES PERFORMED) ──" : "── MIGRATION COMPLETE SUCCESSFULLY ──");

  return {
    dryRun,
    skipOrders,
    counts,
    envPresence: settingsResult.envPresence,
    settingsId: settingsResult.settingsId,
    settingsPayload: settingsResult.settingsPayload,
  };
}

async function main() {
  const rootDir = process.cwd();
  dotenv.config({ path: path.join(rootDir, ".env.local") });

  const { dryRun, skipOrders } = parseCliFlags(process.argv.slice(2));

  const sourceUrl = (
    process.env.SOURCE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();
  const sourceKey = (
    process.env.SOURCE_SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();

  if (!sourceUrl || !sourceKey) {
    console.error("[ABORT] Missing SOURCE_SUPABASE_URL/SUPABASE_URL or service role key in .env.local");
    process.exit(1);
  }

  const sourceClient = createClient(sourceUrl, sourceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let targetClient = null;
  if (!dryRun) {
    const targetUrl = (process.env.TARGET_SUPABASE_URL || "").trim();
    const targetKey = (process.env.TARGET_SUPABASE_SERVICE_ROLE_KEY || "").trim();

    if (!targetUrl || !targetKey) {
      console.error(
        "[ABORT] Live mode requires explicit TARGET_SUPABASE_URL and TARGET_SUPABASE_SERVICE_ROLE_KEY in .env.local (no fallback to SOURCE).",
      );
      process.exit(1);
    }

    if (targetUrl === sourceUrl || targetUrl.includes("whicjuopxnwhoxqgkrnf")) {
      console.error("[ABORT] Refusing to write: TARGET_SUPABASE_URL points to SOURCE (whicjuopxnwhoxqgkrnf).");
      process.exit(1);
    }

    targetClient = createClient(targetUrl, targetKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  await runMigration({
    sourceClient,
    targetClient,
    env: process.env,
    dryRun,
    skipOrders,
    rootDir,
  });
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  main().catch((err) => {
    console.error("[MIGRATION_FAILED]", err?.message || err);
    process.exit(1);
  });
}
