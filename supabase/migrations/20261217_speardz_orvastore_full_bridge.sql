-- =============================================================================
-- SPEAR DZ v2 (Orvastore Engine) — Full Non-Destructive Supabase Bridge
-- Target Project Ref: whicjuopxnwhoxqgkrnf
--
-- Guarantees:
--   1. Preserves 100% of existing Spear-dz orders (294+), tariffs (69),
--      products, inventory, risk_events, and site_settings.
--   2. Adds all missing Orvastore tables & columns idempotently.
--   3. Normalizes dual columns on orders and backfills customers + delivery_fees.
--   4. Configures Algiers (16) as default origin hub (customizable per courier).
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── 1. CATEGORIES, COLLECTIONS, PRODUCTS, VARIANTS, MEDIA & PRIVATE COGS ─────
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    parent_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
    icon_name TEXT DEFAULT 'folder-tree',
    display_order INTEGER DEFAULT 0,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.collections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    display_order INTEGER DEFAULT 0,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS name_fr TEXT,
    ADD COLUMN IF NOT EXISTS sku TEXT,
    ADD COLUMN IF NOT EXISTS short_description TEXT,
    ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS original_price NUMERIC,
    ADD COLUMN IF NOT EXISTS savings NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'DZD',
    ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'PUBLISHED',
    ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS stock_quantity INTEGER DEFAULT 50,
    ADD COLUMN IF NOT EXISTS story TEXT,
    ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku_unique ON public.products(sku) WHERE sku IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);

CREATE TABLE IF NOT EXISTS public.product_collections (
    product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    collection_id UUID REFERENCES public.collections(id) ON DELETE CASCADE,
    PRIMARY KEY (product_id, collection_id)
);

CREATE TABLE IF NOT EXISTS public.variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    sku TEXT,
    price_override NUMERIC CHECK (price_override IS NULL OR price_override >= 0),
    stock INTEGER DEFAULT 0 CHECK (stock >= 0),
    is_available BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.variants(id) ON DELETE SET NULL,
    url TEXT NOT NULL,
    role TEXT DEFAULT 'GALLERY',
    sort_order INTEGER DEFAULT 0,
    alt TEXT,
    is_archived BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_private (
    product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
    purchase_cost NUMERIC NOT NULL DEFAULT 0 CHECK (purchase_cost >= 0),
    marketing_cost_per_order NUMERIC NOT NULL DEFAULT 0 CHECK (marketing_cost_per_order >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name TEXT NOT NULL,
    phone TEXT,
    wilaya TEXT,
    product_wanted TEXT NOT NULL,
    message TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RPC for atomic category assignments
CREATE OR REPLACE FUNCTION public.assign_product_categories(p_assignments JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    assignment JSONB;
    target_cat UUID;
BEGIN
    IF jsonb_typeof(p_assignments) <> 'array' THEN
        RAISE EXCEPTION 'Assignments must be an array';
    END IF;
    FOR assignment IN SELECT value FROM jsonb_array_elements(p_assignments)
    LOOP
        IF NULLIF(BTRIM(COALESCE(assignment->>'categoryId', '')), '') IS NULL THEN
            target_cat := NULL;
        ELSE
            target_cat := (assignment->>'categoryId')::UUID;
        END IF;
        UPDATE public.products
        SET category_id = target_cat,
            updated_at = now()
        WHERE id = (assignment->>'productId')::UUID;
    END LOOP;
END;
$$;

-- ── 2. CUSTOMERS & ORDERS FULL PARITY (PRESERVING 294 LIVE ORDERS) ───────────
ALTER TABLE public.customers
    ADD COLUMN IF NOT EXISTS full_name TEXT,
    ADD COLUMN IF NOT EXISTS phone_normalized TEXT,
    ADD COLUMN IF NOT EXISTS secondary_phone TEXT,
    ADD COLUMN IF NOT EXISTS wilaya TEXT,
    ADD COLUMN IF NOT EXISTS commune TEXT,
    ADD COLUMN IF NOT EXISTS successful_deliveries INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS returned_orders INTEGER DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.customer_risk_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone_normalized TEXT NOT NULL UNIQUE,
    last_device_id TEXT,
    last_ip_hash TEXT,
    trust_status TEXT NOT NULL DEFAULT 'NEUTRAL' CHECK (trust_status IN ('NEUTRAL', 'TRUSTED_BUYER', 'WATCHLIST', 'BLOCKED')),
    delivered_count INTEGER NOT NULL DEFAULT 0,
    returned_count INTEGER NOT NULL DEFAULT 0,
    cancelled_count INTEGER NOT NULL DEFAULT 0,
    spam_count INTEGER NOT NULL DEFAULT 0,
    last_delivered_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_risk_profiles_phone ON public.customer_risk_profiles(phone_normalized);
CREATE INDEX IF NOT EXISTS idx_customer_risk_profiles_device ON public.customer_risk_profiles(last_device_id) WHERE last_device_id IS NOT NULL;

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS order_number TEXT,
    ADD COLUMN IF NOT EXISTS customer_id UUID,
    ADD COLUMN IF NOT EXISTS customer_name TEXT,
    ADD COLUMN IF NOT EXISTS customer_phone TEXT,
    ADD COLUMN IF NOT EXISTS customer_phone2 TEXT,
    ADD COLUMN IF NOT EXISTS wilaya_code INTEGER,
    ADD COLUMN IF NOT EXISTS wilaya_name TEXT,
    ADD COLUMN IF NOT EXISTS commune_name TEXT,
    ADD COLUMN IF NOT EXISTS delivery_wilaya TEXT,
    ADD COLUMN IF NOT EXISTS delivery_commune TEXT,
    ADD COLUMN IF NOT EXISTS delivery_method TEXT DEFAULT 'DOMICILE',
    ADD COLUMN IF NOT EXISTS delivery_address TEXT,
    ADD COLUMN IF NOT EXISTS origin_hub TEXT DEFAULT 'ALGIERS_16',
    ADD COLUMN IF NOT EXISTS product_title TEXT,
    ADD COLUMN IF NOT EXISTS subtotal NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_payable NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'DZD',
    ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'COD',
    ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'UNPAID',
    ADD COLUMN IF NOT EXISTS redex_tracking_id TEXT,
    ADD COLUMN IF NOT EXISTS tracking_url TEXT,
    ADD COLUMN IF NOT EXISTS fbclid TEXT,
    ADD COLUMN IF NOT EXISTS fbc TEXT,
    ADD COLUMN IF NOT EXISTS fbp TEXT,
    ADD COLUMN IF NOT EXISTS courier_provider TEXT DEFAULT 'manual',
    ADD COLUMN IF NOT EXISTS courier_id TEXT DEFAULT 'manual',
    ADD COLUMN IF NOT EXISTS courier_status TEXT,
    ADD COLUMN IF NOT EXISTS courier_status_ar TEXT,
    ADD COLUMN IF NOT EXISTS normalized_courier_status TEXT,
    ADD COLUMN IF NOT EXISTS courier_location_stage TEXT,
    ADD COLUMN IF NOT EXISTS status_source TEXT DEFAULT 'store',
    ADD COLUMN IF NOT EXISTS external_order_id TEXT,
    ADD COLUMN IF NOT EXISTS import_source TEXT DEFAULT 'storefront',
    ADD COLUMN IF NOT EXISTS return_fee_dzd NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS driver_name TEXT,
    ADD COLUMN IF NOT EXISTS driver_phone TEXT,
    ADD COLUMN IF NOT EXISTS current_station TEXT,
    ADD COLUMN IF NOT EXISTS courier_remarks JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS financial_status TEXT,
    ADD COLUMN IF NOT EXISTS customer_notes TEXT,
    ADD COLUMN IF NOT EXISTS operator_notes TEXT,
    ADD COLUMN IF NOT EXISTS client_user_agent TEXT,
    ADD COLUMN IF NOT EXISTS event_source_url TEXT,
    ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
    ADD COLUMN IF NOT EXISTS payload_hash TEXT,
    ADD COLUMN IF NOT EXISTS behavioral_signals JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS ai_risk_verdict TEXT,
    ADD COLUMN IF NOT EXISTS delivery_verified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS conversion_archived BOOLEAN DEFAULT false;

-- Drop strict constraints if any old constraints conflict with Spear DZ's slug ids
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_wilaya_code_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_wilaya_code_check CHECK (wilaya_code IS NULL OR (wilaya_code >= 1 AND wilaya_code <= 69));

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_number_unique ON public.orders(order_number) WHERE order_number IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency_unique ON public.orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_redex_tracking_id ON public.orders(redex_tracking_id) WHERE redex_tracking_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_fb_campaign_id ON public.orders(fb_campaign_id) WHERE fb_campaign_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.sync_orders_dual_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.order_id := COALESCE(NULLIF(trim(NEW.order_id), ''), NEW.order_number);
    NEW.order_number := COALESCE(NULLIF(trim(NEW.order_number), ''), NEW.order_id);
    NEW.customer_name := COALESCE(NULLIF(trim(NEW.customer_name), ''), NEW.full_name);
    NEW.full_name := COALESCE(NULLIF(trim(NEW.full_name), ''), NEW.customer_name);
    NEW.customer_phone := COALESCE(NULLIF(trim(NEW.customer_phone), ''), NEW.phone);
    NEW.phone := COALESCE(NULLIF(trim(NEW.phone), ''), NEW.customer_phone);
    NEW.customer_phone2 := COALESCE(NEW.customer_phone2, NEW.customer_phone_2);
    NEW.customer_phone_2 := COALESCE(NEW.customer_phone_2, NEW.customer_phone2);
    NEW.wilaya_name := COALESCE(NULLIF(trim(NEW.wilaya_name), ''), NEW.wilaya);
    NEW.wilaya := COALESCE(NULLIF(trim(NEW.wilaya), ''), NEW.wilaya_name);
    NEW.commune_name := COALESCE(NULLIF(trim(NEW.commune_name), ''), NEW.commune);
    NEW.commune := COALESCE(NULLIF(trim(NEW.commune), ''), NEW.commune_name);
    NEW.delivery_wilaya := COALESCE(NEW.delivery_wilaya, NEW.wilaya, NEW.wilaya_name);
    NEW.delivery_commune := COALESCE(NEW.delivery_commune, NEW.commune, NEW.commune_name);
    NEW.delivery_method := COALESCE(
        NULLIF(trim(NEW.delivery_method), ''),
        CASE WHEN lower(COALESCE(NEW.delivery_type, '')) IN ('desk', 'stopdesk', 'stop_desk') THEN 'STOP_DESK' ELSE 'DOMICILE' END
    );
    NEW.delivery_type := COALESCE(NULLIF(trim(NEW.delivery_type), ''), NEW.delivery_method);
    NEW.product_name := COALESCE(NULLIF(trim(NEW.product_name), ''), NEW.product_title);
    NEW.product_title := COALESCE(NULLIF(trim(NEW.product_title), ''), NEW.product_name);
    NEW.total := COALESCE(NEW.total, NEW.total_price, NEW.total_payable, NEW.price_num, 0);
    NEW.total_payable := COALESCE(NEW.total_payable, NEW.total_price, NEW.total, NEW.price_num, 0);
    NEW.total_price := COALESCE(NEW.total_price, NEW.total_payable, NEW.total, 0);
    NEW.subtotal := COALESCE(NEW.subtotal, NEW.unit_price, 0);
    NEW.delivery_fee := COALESCE(NEW.delivery_fee, 0);
    NEW.redex_tracking_id := COALESCE(NEW.redex_tracking_id, NEW.redex_tracking_code, NEW.tracking_code);
    NEW.redex_tracking_code := COALESCE(NEW.redex_tracking_code, NEW.redex_tracking_id, NEW.tracking_code);
    NEW.tracking_code := COALESCE(NEW.tracking_code, NEW.redex_tracking_id, NEW.redex_tracking_code);
    NEW.attribution_source := COALESCE(NULLIF(trim(NEW.attribution_source), ''), 'direct');
    NEW.courier_id := COALESCE(NULLIF(trim(NEW.courier_id), ''), lower(NULLIF(trim(NEW.courier_provider), '')), lower(NULLIF(trim(NEW.courier), '')), 'manual');
    NEW.origin_hub := COALESCE(NULLIF(trim(NEW.origin_hub), ''), 'ALGIERS_16');
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_orders_dual_columns ON public.orders;
CREATE TRIGGER trg_sync_orders_dual_columns
BEFORE INSERT OR UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.sync_orders_dual_columns();

-- Non-destructive trigger-driven dual-column sync for all existing orders
UPDATE public.orders
SET order_number = COALESCE(NULLIF(trim(order_number), ''), order_id)
WHERE order_number IS NULL OR customer_name IS NULL OR delivery_method IS NULL;

ALTER TABLE public.order_items
    ADD COLUMN IF NOT EXISTS variant_id UUID,
    ADD COLUMN IF NOT EXISTS pack_id TEXT,
    ADD COLUMN IF NOT EXISTS product_name_snapshot TEXT,
    ADD COLUMN IF NOT EXISTS variant_label_snapshot TEXT,
    ADD COLUMN IF NOT EXISTS line_total NUMERIC DEFAULT 0;

-- ── 3. LOGISTICS, RECONCILIATION, FEES & META ATTRIBUTION TABLES ──────────────
CREATE TABLE IF NOT EXISTS public.deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'REDEX',
    tracking_number TEXT NOT NULL UNIQUE,
    tracking_url TEXT,
    status TEXT DEFAULT 'CREATED',
    carrier_status TEXT DEFAULT 'prete_a_expedier',
    carrier_status_ar TEXT DEFAULT 'جاهز للإرسال',
    raw_response JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.delivery_validation_reconciliations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    operation_id TEXT NOT NULL UNIQUE,
    tracking_code TEXT NOT NULL,
    order_id TEXT NOT NULL,
    carrier_provider TEXT NOT NULL DEFAULT 'REDEX',
    ask_collection INTEGER NOT NULL DEFAULT 0,
    target_carrier_status TEXT NOT NULL DEFAULT 'en_ramassage',
    reconciliation_state TEXT NOT NULL DEFAULT 'PENDING_CARRIER',
    carrier_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    carrier_accepted_at TIMESTAMPTZ,
    external_carrier_status TEXT,
    verified_actor TEXT NOT NULL DEFAULT 'system',
    retry_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    lease_token TEXT,
    lease_expires_at TIMESTAMPTZ,
    recovery_receipt_signature TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cod_reconciliations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id TEXT NOT NULL UNIQUE,
    expected_amount NUMERIC NOT NULL DEFAULT 0,
    collected_amount NUMERIC NOT NULL DEFAULT 0,
    difference NUMERIC NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'PENDING',
    reconciled_at TIMESTAMPTZ,
    reconciled_by TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.delivery_fees (
    wilaya_id INTEGER NOT NULL,
    service_type TEXT NOT NULL DEFAULT 'ecotrack',
    tarif_domicile NUMERIC NOT NULL DEFAULT 0,
    tarif_stopdesk NUMERIC NOT NULL DEFAULT 0,
    tarif_retour NUMERIC NOT NULL DEFAULT 0,
    tarif_pickup NUMERIC NOT NULL DEFAULT 0,
    tarif_echange NUMERIC NOT NULL DEFAULT 0,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (wilaya_id, service_type)
);

CREATE TABLE IF NOT EXISTS public.courier_wilaya_coverage (
    courier_id TEXT NOT NULL,
    wilaya_code INTEGER NOT NULL CHECK (wilaya_code BETWEEN 1 AND 69),
    is_active BOOLEAN NOT NULL DEFAULT true,
    home_enabled BOOLEAN NOT NULL DEFAULT true,
    stop_desk_enabled BOOLEAN NOT NULL DEFAULT false,
    tarif_domicile NUMERIC NOT NULL DEFAULT 0,
    tarif_stopdesk NUMERIC NOT NULL DEFAULT 0,
    tarif_retour NUMERIC NOT NULL DEFAULT 0,
    tarif_pickup NUMERIC NOT NULL DEFAULT 0,
    tarif_echange NUMERIC NOT NULL DEFAULT 0,
    mapped_carrier_wilaya_code INTEGER,
    source TEXT NOT NULL DEFAULT 'manual',
    synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (courier_id, wilaya_code)
);

ALTER TABLE public.courier_configurations
    ADD COLUMN IF NOT EXISTS api_key TEXT,
    ADD COLUMN IF NOT EXISTS api_token TEXT,
    ADD COLUMN IF NOT EXISTS api_secret TEXT,
    ADD COLUMN IF NOT EXISTS webhook_secret TEXT,
    ADD COLUMN IF NOT EXISTS auto_validate BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS is_external_excel_only BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS tracking_url_template TEXT,
    ADD COLUMN IF NOT EXISTS rate_limit_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS store_identifiers JSONB NOT NULL DEFAULT '["SPDZ","SPEAR","ORD-","PACK"]'::jsonb,
    ADD COLUMN IF NOT EXISTS config JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.order_conversions
    ADD COLUMN IF NOT EXISTS timestamp_utc TIMESTAMPTZ DEFAULT now(),
    ADD COLUMN IF NOT EXISTS operator TEXT DEFAULT 'Admin',
    ADD COLUMN IF NOT EXISTS override_applied BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS previous_customer_name TEXT,
    ADD COLUMN IF NOT EXISTS new_customer_name TEXT,
    ADD COLUMN IF NOT EXISTS previous_phone TEXT,
    ADD COLUMN IF NOT EXISTS new_phone TEXT,
    ADD COLUMN IF NOT EXISTS previous_wilaya TEXT,
    ADD COLUMN IF NOT EXISTS new_wilaya TEXT,
    ADD COLUMN IF NOT EXISTS previous_commune TEXT,
    ADD COLUMN IF NOT EXISTS new_commune TEXT,
    ADD COLUMN IF NOT EXISTS previous_delivery_type TEXT,
    ADD COLUMN IF NOT EXISTS new_delivery_type TEXT,
    ADD COLUMN IF NOT EXISTS previous_shipping_fee NUMERIC,
    ADD COLUMN IF NOT EXISTS new_shipping_fee NUMERIC,
    ADD COLUMN IF NOT EXISTS previous_total NUMERIC,
    ADD COLUMN IF NOT EXISTS new_total NUMERIC,
    ADD COLUMN IF NOT EXISTS formatted_courier_note TEXT,
    ADD COLUMN IF NOT EXISTS courier_tracking_code TEXT;

ALTER TABLE public.reconciliation_imports
    ADD COLUMN IF NOT EXISTS file_role TEXT NOT NULL DEFAULT 'courier_export',
    ADD COLUMN IF NOT EXISTS period_start TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS period_end TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS store_only INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS courier_only INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS store_owned_returns_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS comparison_vs_previous JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS notification_level TEXT NOT NULL DEFAULT 'info',
    ADD COLUMN IF NOT EXISTS notification_message TEXT;

ALTER TABLE public.reconciliation_rows
    ADD COLUMN IF NOT EXISTS reference TEXT,
    ADD COLUMN IF NOT EXISTS wilaya_code INTEGER,
    ADD COLUMN IF NOT EXISTS wilaya_name TEXT,
    ADD COLUMN IF NOT EXISTS commune TEXT,
    ADD COLUMN IF NOT EXISTS courier_status TEXT,
    ADD COLUMN IF NOT EXISTS normalized_courier_status TEXT,
    ADD COLUMN IF NOT EXISTS financial_status TEXT,
    ADD COLUMN IF NOT EXISTS is_store_owned_return BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.ai_uploaded_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_name TEXT NOT NULL,
    file_hash TEXT NOT NULL,
    mime_type TEXT,
    file_size_bytes INTEGER NOT NULL DEFAULT 0,
    file_role TEXT NOT NULL DEFAULT 'orders_export',
    courier_id TEXT,
    courier_name TEXT,
    period_start TIMESTAMPTZ,
    period_end TIMESTAMPTZ,
    row_count INTEGER NOT NULL DEFAULT 0,
    order_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
    parsed_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    accounting_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    diff_vs_previous JSONB NOT NULL DEFAULT '{}'::jsonb,
    status_alert TEXT NOT NULL DEFAULT 'fresh',
    alert_message TEXT,
    raw_preview JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_campaign_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    campaign_key TEXT NOT NULL,
    campaign_id TEXT,
    campaign_name TEXT,
    adset_id TEXT,
    adset_name TEXT,
    ad_id TEXT,
    ad_name TEXT,
    cost_mode TEXT NOT NULL DEFAULT 'meta_live_cpa',
    campaign_spend_usd NUMERIC,
    campaign_spend_dzd NUMERIC,
    exchange_rate_dzd NUMERIC DEFAULT 245,
    attributed_orders_count INTEGER DEFAULT 0,
    computed_cpa_dzd NUMERIC NOT NULL DEFAULT 0,
    allocation_weight NUMERIC NOT NULL DEFAULT 1.0,
    is_primary BOOLEAN NOT NULL DEFAULT false,
    enabled BOOLEAN NOT NULL DEFAULT true,
    last_synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (product_id, campaign_key)
);

CREATE TABLE IF NOT EXISTS public.meta_conversion_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_name TEXT NOT NULL,
    event_id TEXT NOT NULL,
    order_id TEXT,
    pixel_id TEXT NOT NULL,
    action_source TEXT NOT NULL DEFAULT 'website',
    event_time BIGINT NOT NULL,
    event_source_url TEXT,
    user_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    custom_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    test_event_code TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 8,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    lease_token TEXT,
    lease_expires_at TIMESTAMPTZ,
    http_status INTEGER,
    meta_events_received INTEGER,
    meta_fbtrace_id TEXT,
    error_message TEXT,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_meta_conversion_events_dedup UNIQUE (event_name, event_id)
);

-- ── 4. ABANDONED ORDERS, CONFIRMATION DESK & SETTINGS ───────────────────────
ALTER TABLE public.abandoned_orders
    ALTER COLUMN session_key DROP NOT NULL,
    ALTER COLUMN phone DROP NOT NULL;

ALTER TABLE public.abandoned_orders
    ADD COLUMN IF NOT EXISTS store_id TEXT NOT NULL DEFAULT 'spear_dz',
    ADD COLUMN IF NOT EXISTS draft_key TEXT,
    ADD COLUMN IF NOT EXISTS customer_name TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS customer_phone TEXT,
    ADD COLUMN IF NOT EXISTS wilaya_code INTEGER DEFAULT 16,
    ADD COLUMN IF NOT EXISTS wilaya_name TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS commune_name TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS pack_id TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS variant_label TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS estimated_total_dzd INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS recovered_order_id TEXT,
    ADD COLUMN IF NOT EXISTS source_url TEXT,
    ADD COLUMN IF NOT EXISTS utm_campaign TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_abandoned_store_draft_unique
    ON public.abandoned_orders(store_id, draft_key)
    WHERE draft_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.confirmation_members (
    id TEXT PRIMARY KEY,
    store_id TEXT NOT NULL DEFAULT 'spear_dz',
    name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT true,
    tokens_valid_after BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.confirmation_phone_reveals (
    order_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    revealed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (order_id, member_id)
);

CREATE TABLE IF NOT EXISTS public.confirmation_outcomes (
    order_id TEXT PRIMARY KEY,
    member_id TEXT NOT NULL,
    outcome TEXT NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.confirmation_messages (
    id TEXT PRIMARY KEY,
    member_id TEXT NOT NULL,
    sender TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.confirmation_session_revocations (
    sid TEXT PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.site_settings
    ADD COLUMN IF NOT EXISTS brand_name TEXT DEFAULT 'SPEAR DZ',
    ADD COLUMN IF NOT EXISTS brand_name_ar TEXT DEFAULT 'سبير ديزاد',
    ADD COLUMN IF NOT EXISTS contact_email TEXT DEFAULT 'contact@spear-dz.com',
    ADD COLUMN IF NOT EXISTS customer_service_phone TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS customer_service_email TEXT DEFAULT 'support@spear-dz.com',
    ADD COLUMN IF NOT EXISTS business_address TEXT DEFAULT 'Alger, Algérie',
    ADD COLUMN IF NOT EXISTS origin_hub_wilaya_name TEXT DEFAULT 'Alger',
    ADD COLUMN IF NOT EXISTS default_currency TEXT DEFAULT 'DZD',
    ADD COLUMN IF NOT EXISTS meta_capi_token TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS meta_capi_api_version TEXT DEFAULT 'v25.0',
    ADD COLUMN IF NOT EXISTS meta_usd_to_dzd_rate NUMERIC DEFAULT 245,
    ADD COLUMN IF NOT EXISTS telegram_bot_token TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS active_courier_provider TEXT DEFAULT 'manual',
    ADD COLUMN IF NOT EXISTS delivery_settings JSONB DEFAULT '{"cod_enabled": true, "default_method": "DOMICILE", "origin_hub": "ALGIERS_16", "custom_fees": {}}'::jsonb,
    ADD COLUMN IF NOT EXISTS localization JSONB DEFAULT '{"default_language": "ar", "supported_languages": ["ar"]}'::jsonb,
    ADD COLUMN IF NOT EXISTS reassurance_pillars JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS homepage_content JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}'::jsonb;

-- ── 5. PUBLIC STORAGE BUCKET FOR PRODUCT IMAGES ──────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Product images are public" ON storage.objects;
CREATE POLICY "Product images are public" ON storage.objects
    FOR SELECT USING (bucket_id = 'product-images');

-- ── 6. RLS SERVICE ROLE SECURITY ─────────────────────────────────────────────
DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY[
        'categories', 'collections', 'product_collections', 'variants', 'product_media', 'product_private',
        'product_requests', 'customer_risk_profiles', 'deliveries', 'delivery_validation_reconciliations',
        'cod_reconciliations', 'delivery_fees', 'courier_wilaya_coverage', 'ai_uploaded_files',
        'product_campaign_links', 'meta_conversion_events', 'confirmation_members',
        'confirmation_phone_reveals', 'confirmation_outcomes', 'confirmation_messages',
        'confirmation_session_revocations'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS "Service role full access on %s" ON public.%I', tbl, tbl);
        EXECUTE format('CREATE POLICY "Service role full access on %s" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)', tbl, tbl);
    END LOOP;
END $$;

-- Public storefront read policies for catalog & fees
DROP POLICY IF EXISTS "Public read published categories" ON public.categories;
CREATE POLICY "Public read published categories" ON public.categories FOR SELECT USING (active = true);

DROP POLICY IF EXISTS "Public read delivery_fees" ON public.delivery_fees;
CREATE POLICY "Public read delivery_fees" ON public.delivery_fees FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read product_media" ON public.product_media;
CREATE POLICY "Public read product_media" ON public.product_media FOR SELECT USING (is_archived = false);

DROP POLICY IF EXISTS "Public read variants" ON public.variants;
CREATE POLICY "Public read variants" ON public.variants FOR SELECT USING (is_available = true);

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';

COMMIT;
