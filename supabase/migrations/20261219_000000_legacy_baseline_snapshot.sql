-- =============================================================================
-- Legacy Baseline Schema Snapshot (Generated Programmatically from SOURCE)
-- Source Project Ref: whicjuopxnwhoxqgkrnf (spear-dz)
-- Generated At: 2026-12-19T17:56:57.761Z
-- Tables: 27 | Views: 0 | Functions: 1 | Triggers: 1 | Indexes: 47
-- Data: NONE (schema only). RLS policies listed in comments at bottom for review.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── 1. TABLES (CREATE TABLE IF NOT EXISTS + ADD COLUMN IF NOT EXISTS) ────────

CREATE TABLE IF NOT EXISTS public."abandoned_orders" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "session_key" text NOT NULL,
    "store_id" text DEFAULT 'spear_dz'::text NOT NULL,
    "full_name" text DEFAULT ''::text,
    "phone" text NOT NULL,
    "wilaya" text DEFAULT ''::text,
    "commune" text DEFAULT ''::text,
    "product_name" text DEFAULT ''::text,
    "pack_id" text DEFAULT ''::text,
    "total_price" numeric DEFAULT 0,
    "status" text DEFAULT 'abandoned'::text NOT NULL,
    "recovered_order_id" text,
    "utm_campaign" text,
    "fb_campaign_id" text,
    "source_url" text,
    "notes" text,
    "metadata" jsonb DEFAULT '{}'::jsonb,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."abandoned_orders"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "session_key" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "store_id" text DEFAULT 'spear_dz'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "full_name" text DEFAULT ''::text,
    ADD COLUMN IF NOT EXISTS "phone" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "wilaya" text DEFAULT ''::text,
    ADD COLUMN IF NOT EXISTS "commune" text DEFAULT ''::text,
    ADD COLUMN IF NOT EXISTS "product_name" text DEFAULT ''::text,
    ADD COLUMN IF NOT EXISTS "pack_id" text DEFAULT ''::text,
    ADD COLUMN IF NOT EXISTS "total_price" numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'abandoned'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "recovered_order_id" text,
    ADD COLUMN IF NOT EXISTS "utm_campaign" text,
    ADD COLUMN IF NOT EXISTS "fb_campaign_id" text,
    ADD COLUMN IF NOT EXISTS "source_url" text,
    ADD COLUMN IF NOT EXISTS "notes" text,
    ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."ad_spend_snapshots" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "snapshot_date" date NOT NULL,
    "platform" text DEFAULT 'meta'::text NOT NULL,
    "campaign_id" text,
    "campaign_name" text,
    "pack_id" text,
    "spend_usd" numeric DEFAULT 0 NOT NULL,
    "spend_dzd" numeric DEFAULT 0 NOT NULL,
    "exchange_rate_dzd" numeric DEFAULT 245 NOT NULL,
    "impressions" integer DEFAULT 0,
    "clicks" integer DEFAULT 0,
    "purchases_reported" integer DEFAULT 0,
    "notes" text,
    "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."ad_spend_snapshots"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "snapshot_date" date NOT NULL,
    ADD COLUMN IF NOT EXISTS "platform" text DEFAULT 'meta'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "campaign_id" text,
    ADD COLUMN IF NOT EXISTS "campaign_name" text,
    ADD COLUMN IF NOT EXISTS "pack_id" text,
    ADD COLUMN IF NOT EXISTS "spend_usd" numeric DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "spend_dzd" numeric DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "exchange_rate_dzd" numeric DEFAULT 245 NOT NULL,
    ADD COLUMN IF NOT EXISTS "impressions" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "clicks" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "purchases_reported" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "notes" text,
    ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."admin_session_revocations" (
    "sid" text NOT NULL,
    "revoked_at" timestamp with time zone DEFAULT now() NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "reason" text DEFAULT 'ADMIN_LOGOUT'::text
);

ALTER TABLE public."admin_session_revocations"
    ADD COLUMN IF NOT EXISTS "sid" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "revoked_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone NOT NULL,
    ADD COLUMN IF NOT EXISTS "reason" text DEFAULT 'ADMIN_LOGOUT'::text;

CREATE TABLE IF NOT EXISTS public."audit_logs" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "action" text NOT NULL,
    "entity_type" text NOT NULL,
    "entity_id" text,
    "actor" text DEFAULT 'admin'::text NOT NULL,
    "payload" jsonb,
    "ip_hash" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."audit_logs"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "action" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "entity_type" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "entity_id" text,
    ADD COLUMN IF NOT EXISTS "actor" text DEFAULT 'admin'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "payload" jsonb,
    ADD COLUMN IF NOT EXISTS "ip_hash" text,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."confirmation_team" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "name" text NOT NULL,
    "phone" text NOT NULL,
    "username" text,
    "pin_hash" text NOT NULL,
    "role" text DEFAULT 'agent'::text NOT NULL,
    "commission_per_order" numeric DEFAULT 0 NOT NULL,
    "active" boolean DEFAULT true NOT NULL,
    "metadata" jsonb DEFAULT '{}'::jsonb,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."confirmation_team"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "phone" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "username" text,
    ADD COLUMN IF NOT EXISTS "pin_hash" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "role" text DEFAULT 'agent'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "commission_per_order" numeric DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "active" boolean DEFAULT true NOT NULL,
    ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."contact_messages" (
    "id" bigint NOT NULL,
    "name" text NOT NULL,
    "phone" text NOT NULL,
    "email" text,
    "subject" text DEFAULT 'order'::text NOT NULL,
    "message" text NOT NULL,
    "source" text DEFAULT 'storefront-contact'::text,
    "status" text DEFAULT 'new'::text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."contact_messages"
    ADD COLUMN IF NOT EXISTS "id" bigint NOT NULL,
    ADD COLUMN IF NOT EXISTS "name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "phone" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "email" text,
    ADD COLUMN IF NOT EXISTS "subject" text DEFAULT 'order'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "message" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "source" text DEFAULT 'storefront-contact'::text,
    ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'new'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."courier_api_logs" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "courier_id" text NOT NULL,
    "endpoint" text NOT NULL,
    "method" text DEFAULT 'GET'::text NOT NULL,
    "status_code" integer,
    "latency_ms" integer,
    "success" boolean DEFAULT true NOT NULL,
    "error_message" text,
    "payload_summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."courier_api_logs"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "courier_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "endpoint" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "method" text DEFAULT 'GET'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "status_code" integer,
    ADD COLUMN IF NOT EXISTS "latency_ms" integer,
    ADD COLUMN IF NOT EXISTS "success" boolean DEFAULT true NOT NULL,
    ADD COLUMN IF NOT EXISTS "error_message" text,
    ADD COLUMN IF NOT EXISTS "payload_summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."courier_configurations" (
    "id" text NOT NULL,
    "name" text NOT NULL,
    "name_ar" text,
    "family" text DEFAULT 'custom'::text NOT NULL,
    "base_url" text DEFAULT ''::text,
    "is_active" boolean DEFAULT false NOT NULL,
    "is_default" boolean DEFAULT false NOT NULL,
    "supports_stop_desk" boolean DEFAULT true NOT NULL,
    "api_key_encrypted" text,
    "api_token_encrypted" text,
    "api_secret_encrypted" text,
    "account_id" text,
    "origin_hub" text DEFAULT '16'::text,
    "webhook_secret_encrypted" text,
    "auto_validate" boolean DEFAULT false NOT NULL,
    "tracking_url_template" text,
    "config" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "last_synced_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."courier_configurations"
    ADD COLUMN IF NOT EXISTS "id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "name_ar" text,
    ADD COLUMN IF NOT EXISTS "family" text DEFAULT 'custom'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "base_url" text DEFAULT ''::text,
    ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT false NOT NULL,
    ADD COLUMN IF NOT EXISTS "is_default" boolean DEFAULT false NOT NULL,
    ADD COLUMN IF NOT EXISTS "supports_stop_desk" boolean DEFAULT true NOT NULL,
    ADD COLUMN IF NOT EXISTS "api_key_encrypted" text,
    ADD COLUMN IF NOT EXISTS "api_token_encrypted" text,
    ADD COLUMN IF NOT EXISTS "api_secret_encrypted" text,
    ADD COLUMN IF NOT EXISTS "account_id" text,
    ADD COLUMN IF NOT EXISTS "origin_hub" text DEFAULT '16'::text,
    ADD COLUMN IF NOT EXISTS "webhook_secret_encrypted" text,
    ADD COLUMN IF NOT EXISTS "auto_validate" boolean DEFAULT false NOT NULL,
    ADD COLUMN IF NOT EXISTS "tracking_url_template" text,
    ADD COLUMN IF NOT EXISTS "config" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "last_synced_at" timestamp with time zone,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."courier_stop_desks" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "courier_id" text NOT NULL,
    "station_code" text NOT NULL,
    "name" text NOT NULL,
    "wilaya_code" integer NOT NULL,
    "commune" text,
    "address" text,
    "phones" jsonb DEFAULT '[]'::jsonb NOT NULL,
    "map_url" text,
    "working_hours" text,
    "is_active" boolean DEFAULT true NOT NULL,
    "synced_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."courier_stop_desks"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "courier_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "station_code" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "wilaya_code" integer NOT NULL,
    ADD COLUMN IF NOT EXISTS "commune" text,
    ADD COLUMN IF NOT EXISTS "address" text,
    ADD COLUMN IF NOT EXISTS "phones" jsonb DEFAULT '[]'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "map_url" text,
    ADD COLUMN IF NOT EXISTS "working_hours" text,
    ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL,
    ADD COLUMN IF NOT EXISTS "synced_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."courier_tracking_events" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "order_id" text NOT NULL,
    "courier" text NOT NULL,
    "tracking_code" text NOT NULL,
    "status" text NOT NULL,
    "status_description" text,
    "location" text,
    "event_timestamp" timestamp with time zone DEFAULT now(),
    "raw_payload" jsonb,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."courier_tracking_events"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "order_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "courier" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "tracking_code" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "status" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "status_description" text,
    ADD COLUMN IF NOT EXISTS "location" text,
    ADD COLUMN IF NOT EXISTS "event_timestamp" timestamp with time zone DEFAULT now(),
    ADD COLUMN IF NOT EXISTS "raw_payload" jsonb,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."customers" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "customer_id" text NOT NULL,
    "phone" text NOT NULL,
    "name" text,
    "total_orders" integer DEFAULT 1,
    "completed" integer DEFAULT 0,
    "cancelled" integer DEFAULT 0,
    "rejected" integer DEFAULT 0,
    "no_response" integer DEFAULT 0,
    "trust_score" integer DEFAULT 100,
    "risk_level" text DEFAULT 'LOW'::text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."customers"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "customer_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "phone" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "name" text,
    ADD COLUMN IF NOT EXISTS "total_orders" integer DEFAULT 1,
    ADD COLUMN IF NOT EXISTS "completed" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "cancelled" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "rejected" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "no_response" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "trust_score" integer DEFAULT 100,
    ADD COLUMN IF NOT EXISTS "risk_level" text DEFAULT 'LOW'::text,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."inventory" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "product_id" uuid,
    "sku" text NOT NULL,
    "stock_quantity" integer DEFAULT 0 NOT NULL,
    "reserved_quantity" integer DEFAULT 0 NOT NULL,
    "warehouse_location" text DEFAULT 'Algiers Central'::text,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."inventory"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "product_id" uuid,
    ADD COLUMN IF NOT EXISTS "sku" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "stock_quantity" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "reserved_quantity" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "warehouse_location" text DEFAULT 'Algiers Central'::text,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."order_conversions" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "order_id" text NOT NULL,
    "source_order_id" text,
    "conversion_sequence" integer DEFAULT 1 NOT NULL,
    "actor" text DEFAULT 'admin'::text NOT NULL,
    "reason" text DEFAULT 'Order conversion'::text NOT NULL,
    "previous_state" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "new_state" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "diff" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "financial_difference" numeric DEFAULT 0,
    "new_tracking_code" text,
    "metadata" jsonb DEFAULT '{}'::jsonb,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."order_conversions"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "order_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "source_order_id" text,
    ADD COLUMN IF NOT EXISTS "conversion_sequence" integer DEFAULT 1 NOT NULL,
    ADD COLUMN IF NOT EXISTS "actor" text DEFAULT 'admin'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "reason" text DEFAULT 'Order conversion'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "previous_state" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "new_state" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "diff" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "financial_difference" numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "new_tracking_code" text,
    ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."order_items" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "order_id" text NOT NULL,
    "product_name" text NOT NULL,
    "quantity" integer DEFAULT 1 NOT NULL,
    "unit_price" numeric NOT NULL,
    "total_price" numeric NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."order_items"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "order_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "product_name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "quantity" integer DEFAULT 1 NOT NULL,
    ADD COLUMN IF NOT EXISTS "unit_price" numeric NOT NULL,
    ADD COLUMN IF NOT EXISTS "total_price" numeric NOT NULL,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."order_status_history" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "order_id" text NOT NULL,
    "from_status" text NOT NULL,
    "to_status" text NOT NULL,
    "changed_by" text DEFAULT 'admin'::text NOT NULL,
    "notes" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."order_status_history"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "order_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "from_status" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "to_status" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "changed_by" text DEFAULT 'admin'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "notes" text,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."order_timeline_events" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "order_id" text NOT NULL,
    "event_type" text DEFAULT 'STATUS_CHANGE'::text NOT NULL,
    "title" text,
    "actor" text DEFAULT 'system'::text NOT NULL,
    "message" text,
    "description" text,
    "tracking_number" text,
    "metadata" jsonb DEFAULT '{}'::jsonb,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."order_timeline_events"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "order_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "event_type" text DEFAULT 'STATUS_CHANGE'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "title" text,
    ADD COLUMN IF NOT EXISTS "actor" text DEFAULT 'system'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "message" text,
    ADD COLUMN IF NOT EXISTS "description" text,
    ADD COLUMN IF NOT EXISTS "tracking_number" text,
    ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."orders" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "order_id" text NOT NULL,
    "store_id" text DEFAULT 'spear_dz'::text NOT NULL,
    "full_name" text NOT NULL,
    "phone" text NOT NULL,
    "wilaya" text NOT NULL,
    "commune" text,
    "delivery_type" text DEFAULT 'home'::text,
    "delivery_time" text DEFAULT 'normal'::text,
    "product_name" text DEFAULT 'PACK HIGH-TECH 5 EN 1'::text NOT NULL,
    "quantity" integer DEFAULT 1 NOT NULL,
    "unit_price" numeric,
    "price_num" numeric,
    "product_total" text,
    "shipping_fee" text,
    "total_price" numeric,
    "grand_total" text,
    "status" text DEFAULT 'pending'::text NOT NULL,
    "courier" text DEFAULT 'manual'::text,
    "tracking_code" text,
    "redex_tracking_code" text,
    "in_redex" boolean DEFAULT false,
    "risk_score" integer DEFAULT 0,
    "risk_level" text DEFAULT 'LOW'::text,
    "risk_decision" text DEFAULT 'ALLOW'::text,
    "risk_reasons" text,
    "notes" text,
    "remarks" jsonb,
    "client_ip" text,
    "client_ip_hash" text,
    "device_id" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    "customer_phone_2" text,
    "pack_id" text,
    "discount_dzd" numeric DEFAULT 0,
    "original_total_dzd" numeric,
    "is_switched" boolean DEFAULT false,
    "conversion_count" integer DEFAULT 0,
    "source_order_id" text,
    "is_spam" boolean DEFAULT false,
    "manual_status_override" boolean DEFAULT false,
    "wilaya_warning" boolean DEFAULT false,
    "carrier_status" text,
    "carrier_status_ar" text,
    "courier_last_synced_at" timestamp with time zone,
    "assigned_to" uuid,
    "confirmed_by" text,
    "confirmed_at" timestamp with time zone,
    "fb_campaign_id" text,
    "fb_adset_id" text,
    "fb_ad_id" text,
    "utm_campaign" text,
    "attribution_source" text,
    "tracking_checkpoints" jsonb DEFAULT '[]'::jsonb,
    "desk_info" jsonb,
    "metadata" jsonb DEFAULT '{}'::jsonb
);

ALTER TABLE public."orders"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "order_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "store_id" text DEFAULT 'spear_dz'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "full_name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "phone" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "wilaya" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "commune" text,
    ADD COLUMN IF NOT EXISTS "delivery_type" text DEFAULT 'home'::text,
    ADD COLUMN IF NOT EXISTS "delivery_time" text DEFAULT 'normal'::text,
    ADD COLUMN IF NOT EXISTS "product_name" text DEFAULT 'PACK HIGH-TECH 5 EN 1'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "quantity" integer DEFAULT 1 NOT NULL,
    ADD COLUMN IF NOT EXISTS "unit_price" numeric,
    ADD COLUMN IF NOT EXISTS "price_num" numeric,
    ADD COLUMN IF NOT EXISTS "product_total" text,
    ADD COLUMN IF NOT EXISTS "shipping_fee" text,
    ADD COLUMN IF NOT EXISTS "total_price" numeric,
    ADD COLUMN IF NOT EXISTS "grand_total" text,
    ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'pending'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "courier" text DEFAULT 'manual'::text,
    ADD COLUMN IF NOT EXISTS "tracking_code" text,
    ADD COLUMN IF NOT EXISTS "redex_tracking_code" text,
    ADD COLUMN IF NOT EXISTS "in_redex" boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS "risk_score" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "risk_level" text DEFAULT 'LOW'::text,
    ADD COLUMN IF NOT EXISTS "risk_decision" text DEFAULT 'ALLOW'::text,
    ADD COLUMN IF NOT EXISTS "risk_reasons" text,
    ADD COLUMN IF NOT EXISTS "notes" text,
    ADD COLUMN IF NOT EXISTS "remarks" jsonb,
    ADD COLUMN IF NOT EXISTS "client_ip" text,
    ADD COLUMN IF NOT EXISTS "client_ip_hash" text,
    ADD COLUMN IF NOT EXISTS "device_id" text,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "customer_phone_2" text,
    ADD COLUMN IF NOT EXISTS "pack_id" text,
    ADD COLUMN IF NOT EXISTS "discount_dzd" numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "original_total_dzd" numeric,
    ADD COLUMN IF NOT EXISTS "is_switched" boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS "conversion_count" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "source_order_id" text,
    ADD COLUMN IF NOT EXISTS "is_spam" boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS "manual_status_override" boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS "wilaya_warning" boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS "carrier_status" text,
    ADD COLUMN IF NOT EXISTS "carrier_status_ar" text,
    ADD COLUMN IF NOT EXISTS "courier_last_synced_at" timestamp with time zone,
    ADD COLUMN IF NOT EXISTS "assigned_to" uuid,
    ADD COLUMN IF NOT EXISTS "confirmed_by" text,
    ADD COLUMN IF NOT EXISTS "confirmed_at" timestamp with time zone,
    ADD COLUMN IF NOT EXISTS "fb_campaign_id" text,
    ADD COLUMN IF NOT EXISTS "fb_adset_id" text,
    ADD COLUMN IF NOT EXISTS "fb_ad_id" text,
    ADD COLUMN IF NOT EXISTS "utm_campaign" text,
    ADD COLUMN IF NOT EXISTS "attribution_source" text,
    ADD COLUMN IF NOT EXISTS "tracking_checkpoints" jsonb DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "desk_info" jsonb,
    ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public."products" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "slug" text NOT NULL,
    "name" text NOT NULL,
    "description" text,
    "base_price" numeric NOT NULL,
    "compare_price" numeric,
    "cost_price" numeric,
    "is_bundle" boolean DEFAULT false,
    "bundle_items" jsonb,
    "active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."products"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "slug" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "description" text,
    ADD COLUMN IF NOT EXISTS "base_price" numeric NOT NULL,
    ADD COLUMN IF NOT EXISTS "compare_price" numeric,
    ADD COLUMN IF NOT EXISTS "cost_price" numeric,
    ADD COLUMN IF NOT EXISTS "is_bundle" boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS "bundle_items" jsonb,
    ADD COLUMN IF NOT EXISTS "active" boolean DEFAULT true,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."rate_limits" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "ip" text,
    "device_id" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."rate_limits"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "ip" text,
    ADD COLUMN IF NOT EXISTS "device_id" text,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."reconciliation_imports" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "courier_id" text NOT NULL,
    "courier_name" text NOT NULL,
    "source_type" text DEFAULT 'excel'::text NOT NULL,
    "file_name" text,
    "file_hash" text,
    "total_rows" integer DEFAULT 0 NOT NULL,
    "matched_count" integer DEFAULT 0 NOT NULL,
    "matched_synced" integer DEFAULT 0 NOT NULL,
    "matched_unsynced" integer DEFAULT 0 NOT NULL,
    "amount_mismatch_count" integer DEFAULT 0 NOT NULL,
    "status_mismatch_count" integer DEFAULT 0 NOT NULL,
    "unmatched_count" integer DEFAULT 0 NOT NULL,
    "duplicates_count" integer DEFAULT 0 NOT NULL,
    "accounting_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "ai_summary" text,
    "created_by" text DEFAULT 'admin'::text,
    "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."reconciliation_imports"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "courier_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "courier_name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "source_type" text DEFAULT 'excel'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "file_name" text,
    ADD COLUMN IF NOT EXISTS "file_hash" text,
    ADD COLUMN IF NOT EXISTS "total_rows" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "matched_count" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "matched_synced" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "matched_unsynced" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "amount_mismatch_count" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "status_mismatch_count" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "unmatched_count" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "duplicates_count" integer DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS "accounting_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "ai_summary" text,
    ADD COLUMN IF NOT EXISTS "created_by" text DEFAULT 'admin'::text,
    ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."reconciliation_rows" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "import_id" uuid NOT NULL,
    "courier_id" text NOT NULL,
    "bucket" text DEFAULT 'unmatched'::text NOT NULL,
    "match_status" text DEFAULT 'unmatched'::text NOT NULL,
    "store_order_id" text,
    "tracking_code" text,
    "reference" text,
    "customer_name" text,
    "customer_phone" text,
    "wilaya_code" integer,
    "wilaya_name" text,
    "commune" text,
    "store_status" text,
    "courier_status" text,
    "normalized_courier_status" text,
    "cod_amount" numeric DEFAULT 0,
    "expected_amount" numeric DEFAULT 0,
    "delivery_fee" numeric DEFAULT 0,
    "return_fee" numeric DEFAULT 0,
    "diff" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "resolution_status" text DEFAULT 'open'::text NOT NULL,
    "resolved_by" text,
    "resolved_at" timestamp with time zone,
    "raw_row" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."reconciliation_rows"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "import_id" uuid NOT NULL,
    ADD COLUMN IF NOT EXISTS "courier_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "bucket" text DEFAULT 'unmatched'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "match_status" text DEFAULT 'unmatched'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "store_order_id" text,
    ADD COLUMN IF NOT EXISTS "tracking_code" text,
    ADD COLUMN IF NOT EXISTS "reference" text,
    ADD COLUMN IF NOT EXISTS "customer_name" text,
    ADD COLUMN IF NOT EXISTS "customer_phone" text,
    ADD COLUMN IF NOT EXISTS "wilaya_code" integer,
    ADD COLUMN IF NOT EXISTS "wilaya_name" text,
    ADD COLUMN IF NOT EXISTS "commune" text,
    ADD COLUMN IF NOT EXISTS "store_status" text,
    ADD COLUMN IF NOT EXISTS "courier_status" text,
    ADD COLUMN IF NOT EXISTS "normalized_courier_status" text,
    ADD COLUMN IF NOT EXISTS "cod_amount" numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "expected_amount" numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "delivery_fee" numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "return_fee" numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "diff" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "resolution_status" text DEFAULT 'open'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "resolved_by" text,
    ADD COLUMN IF NOT EXISTS "resolved_at" timestamp with time zone,
    ADD COLUMN IF NOT EXISTS "raw_row" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."risk_events" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "event_id" text NOT NULL,
    "event_type" text DEFAULT 'ORDER_SUBMISSION'::text NOT NULL,
    "store_id" text DEFAULT 'spear_dz'::text,
    "order_id" text,
    "actor_phone" text,
    "device_id" text,
    "ip_hash" text,
    "score" integer DEFAULT 0,
    "reasons" text,
    "metadata" jsonb,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."risk_events"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "event_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "event_type" text DEFAULT 'ORDER_SUBMISSION'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "store_id" text DEFAULT 'spear_dz'::text,
    ADD COLUMN IF NOT EXISTS "order_id" text,
    ADD COLUMN IF NOT EXISTS "actor_phone" text,
    ADD COLUMN IF NOT EXISTS "device_id" text,
    ADD COLUMN IF NOT EXISTS "ip_hash" text,
    ADD COLUMN IF NOT EXISTS "score" integer DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "reasons" text,
    ADD COLUMN IF NOT EXISTS "metadata" jsonb,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."shipping_tariffs" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "wilaya_code" integer NOT NULL,
    "wilaya_name" text NOT NULL,
    "wilaya_name_ar" text,
    "home_fee" numeric DEFAULT 600 NOT NULL,
    "desk_fee" numeric DEFAULT 400 NOT NULL,
    "delivery_time" text DEFAULT '24 - 48 H'::text,
    "courier" text DEFAULT 'general'::text,
    "active" boolean DEFAULT true,
    "updated_by" text DEFAULT 'admin'::text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."shipping_tariffs"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "wilaya_code" integer NOT NULL,
    ADD COLUMN IF NOT EXISTS "wilaya_name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "wilaya_name_ar" text,
    ADD COLUMN IF NOT EXISTS "home_fee" numeric DEFAULT 600 NOT NULL,
    ADD COLUMN IF NOT EXISTS "desk_fee" numeric DEFAULT 400 NOT NULL,
    ADD COLUMN IF NOT EXISTS "delivery_time" text DEFAULT '24 - 48 H'::text,
    ADD COLUMN IF NOT EXISTS "courier" text DEFAULT 'general'::text,
    ADD COLUMN IF NOT EXISTS "active" boolean DEFAULT true,
    ADD COLUMN IF NOT EXISTS "updated_by" text DEFAULT 'admin'::text,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."site_settings" (
    "id" text DEFAULT 'default'::text NOT NULL,
    "store_name" text DEFAULT 'SPEAR.DZ'::text,
    "store_name_ar" text DEFAULT 'سبير ديزاد'::text,
    "contact_phone" text,
    "whatsapp" text,
    "origin_hub_wilaya_code" integer DEFAULT 16,
    "default_courier" text DEFAULT 'manual'::text,
    "meta_pixel_id" text,
    "meta_capi_token_encrypted" text,
    "meta_test_event_code" text,
    "telegram_bot_token_encrypted" text,
    "telegram_chat_id" text,
    "telegram_alerts_enabled" boolean DEFAULT false,
    "gemini_api_key_encrypted" text,
    "gemini_model" text DEFAULT 'gemini-2.5-flash'::text,
    "whatsapp_templates" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "dashboard_preferences" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "integrations" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "updated_by" text DEFAULT 'admin'::text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."site_settings"
    ADD COLUMN IF NOT EXISTS "id" text DEFAULT 'default'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "store_name" text DEFAULT 'SPEAR.DZ'::text,
    ADD COLUMN IF NOT EXISTS "store_name_ar" text DEFAULT 'سبير ديزاد'::text,
    ADD COLUMN IF NOT EXISTS "contact_phone" text,
    ADD COLUMN IF NOT EXISTS "whatsapp" text,
    ADD COLUMN IF NOT EXISTS "origin_hub_wilaya_code" integer DEFAULT 16,
    ADD COLUMN IF NOT EXISTS "default_courier" text DEFAULT 'manual'::text,
    ADD COLUMN IF NOT EXISTS "meta_pixel_id" text,
    ADD COLUMN IF NOT EXISTS "meta_capi_token_encrypted" text,
    ADD COLUMN IF NOT EXISTS "meta_test_event_code" text,
    ADD COLUMN IF NOT EXISTS "telegram_bot_token_encrypted" text,
    ADD COLUMN IF NOT EXISTS "telegram_chat_id" text,
    ADD COLUMN IF NOT EXISTS "telegram_alerts_enabled" boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS "gemini_api_key_encrypted" text,
    ADD COLUMN IF NOT EXISTS "gemini_model" text DEFAULT 'gemini-2.5-flash'::text,
    ADD COLUMN IF NOT EXISTS "whatsapp_templates" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "dashboard_preferences" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "integrations" jsonb DEFAULT '{}'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_by" text DEFAULT 'admin'::text,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."storefront_config" (
    "slug" text NOT NULL,
    "config" jsonb NOT NULL,
    "updated_by" text DEFAULT 'admin'::text,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."storefront_config"
    ADD COLUMN IF NOT EXISTS "slug" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "config" jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "updated_by" text DEFAULT 'admin'::text,
    ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."team_chat_messages" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "sender_id" text NOT NULL,
    "sender_name" text NOT NULL,
    "sender_role" text DEFAULT 'agent'::text NOT NULL,
    "order_id" text,
    "body" text NOT NULL,
    "read_by" jsonb DEFAULT '[]'::jsonb NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."team_chat_messages"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "sender_id" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "sender_name" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "sender_role" text DEFAULT 'agent'::text NOT NULL,
    ADD COLUMN IF NOT EXISTS "order_id" text,
    ADD COLUMN IF NOT EXISTS "body" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "read_by" jsonb DEFAULT '[]'::jsonb NOT NULL,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE TABLE IF NOT EXISTS public."watchlist" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "identifier" text NOT NULL,
    "identifier_type" text DEFAULT 'phone'::text,
    "reason" text,
    "status" text DEFAULT 'active'::text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "expires_at" timestamp with time zone
);

ALTER TABLE public."watchlist"
    ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    ADD COLUMN IF NOT EXISTS "identifier" text NOT NULL,
    ADD COLUMN IF NOT EXISTS "identifier_type" text DEFAULT 'phone'::text,
    ADD COLUMN IF NOT EXISTS "reason" text,
    ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active'::text,
    ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone;

-- ── 2. CONSTRAINTS (PK, UNIQUE, CHECK, FOREIGN KEY — IDEMPOTENT) ─────────────

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'abandoned_orders_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."abandoned_orders" ADD CONSTRAINT "abandoned_orders_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'ad_spend_snapshots_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."ad_spend_snapshots" ADD CONSTRAINT "ad_spend_snapshots_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'admin_session_revocations_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."admin_session_revocations" ADD CONSTRAINT "admin_session_revocations_pkey" PRIMARY KEY (sid);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'audit_logs_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."audit_logs" ADD CONSTRAINT "audit_logs_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'confirmation_team_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."confirmation_team" ADD CONSTRAINT "confirmation_team_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'contact_messages_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."contact_messages" ADD CONSTRAINT "contact_messages_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'courier_api_logs_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."courier_api_logs" ADD CONSTRAINT "courier_api_logs_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'courier_configurations_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."courier_configurations" ADD CONSTRAINT "courier_configurations_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'courier_stop_desks_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."courier_stop_desks" ADD CONSTRAINT "courier_stop_desks_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'courier_tracking_events_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."courier_tracking_events" ADD CONSTRAINT "courier_tracking_events_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'customers_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."customers" ADD CONSTRAINT "customers_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'inventory_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."inventory" ADD CONSTRAINT "inventory_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'order_conversions_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."order_conversions" ADD CONSTRAINT "order_conversions_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'order_items_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."order_items" ADD CONSTRAINT "order_items_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'order_status_history_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."order_status_history" ADD CONSTRAINT "order_status_history_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'order_timeline_events_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."order_timeline_events" ADD CONSTRAINT "order_timeline_events_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'orders_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."orders" ADD CONSTRAINT "orders_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'products_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."products" ADD CONSTRAINT "products_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'rate_limits_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."rate_limits" ADD CONSTRAINT "rate_limits_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'reconciliation_imports_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."reconciliation_imports" ADD CONSTRAINT "reconciliation_imports_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'reconciliation_rows_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."reconciliation_rows" ADD CONSTRAINT "reconciliation_rows_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'risk_events_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."risk_events" ADD CONSTRAINT "risk_events_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'shipping_tariffs_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."shipping_tariffs" ADD CONSTRAINT "shipping_tariffs_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'site_settings_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."site_settings" ADD CONSTRAINT "site_settings_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'storefront_config_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."storefront_config" ADD CONSTRAINT "storefront_config_pkey" PRIMARY KEY (slug);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'team_chat_messages_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."team_chat_messages" ADD CONSTRAINT "team_chat_messages_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'watchlist_pkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."watchlist" ADD CONSTRAINT "watchlist_pkey" PRIMARY KEY (id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'abandoned_orders_session_key_key' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."abandoned_orders" ADD CONSTRAINT "abandoned_orders_session_key_key" UNIQUE (session_key);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'confirmation_team_phone_key' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."confirmation_team" ADD CONSTRAINT "confirmation_team_phone_key" UNIQUE (phone);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'courier_stop_desks_courier_id_station_code_key' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."courier_stop_desks" ADD CONSTRAINT "courier_stop_desks_courier_id_station_code_key" UNIQUE (courier_id, station_code);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'customers_customer_id_key' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."customers" ADD CONSTRAINT "customers_customer_id_key" UNIQUE (customer_id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'customers_phone_key' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."customers" ADD CONSTRAINT "customers_phone_key" UNIQUE (phone);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'inventory_sku_key' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."inventory" ADD CONSTRAINT "inventory_sku_key" UNIQUE (sku);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'orders_order_id_key' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."orders" ADD CONSTRAINT "orders_order_id_key" UNIQUE (order_id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'products_slug_key' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."products" ADD CONSTRAINT "products_slug_key" UNIQUE (slug);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'risk_events_event_id_key' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."risk_events" ADD CONSTRAINT "risk_events_event_id_key" UNIQUE (event_id);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'uq_wilaya_courier' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."shipping_tariffs" ADD CONSTRAINT "uq_wilaya_courier" UNIQUE (wilaya_code, courier);
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'contact_messages_status_check' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."contact_messages" ADD CONSTRAINT "contact_messages_status_check" CHECK ((status = ANY (ARRAY['new'::text, 'read'::text, 'replied'::text, 'closed'::text])));
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'courier_stop_desks_wilaya_code_check' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."courier_stop_desks" ADD CONSTRAINT "courier_stop_desks_wilaya_code_check" CHECK (((wilaya_code >= 1) AND (wilaya_code <= 69)));
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'inventory_product_id_fkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."inventory" ADD CONSTRAINT "inventory_product_id_fkey" FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'order_items_order_id_fkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE;
    END IF;
END $$;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'reconciliation_rows_import_id_fkey' AND connamespace = 'public'::regnamespace) THEN
        ALTER TABLE public."reconciliation_rows" ADD CONSTRAINT "reconciliation_rows_import_id_fkey" FOREIGN KEY (import_id) REFERENCES reconciliation_imports(id) ON DELETE CASCADE;
    END IF;
END $$;

-- ── 3. INDEXES (NON-CONSTRAINT — IDEMPOTENT) ─────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_abandoned_orders_phone ON public.abandoned_orders USING btree (phone);
CREATE INDEX IF NOT EXISTS idx_abandoned_orders_status ON public.abandoned_orders USING btree (status);
CREATE INDEX IF NOT EXISTS idx_abandoned_orders_updated_at ON public.abandoned_orders USING btree (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ad_spend_snapshots_date ON public.ad_spend_snapshots USING btree (snapshot_date DESC);
CREATE INDEX IF NOT EXISTS idx_ad_spend_snapshots_pack ON public.ad_spend_snapshots USING btree (pack_id) WHERE (pack_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_admin_session_revocations_expires ON public.admin_session_revocations USING btree (expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs USING btree (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_confirmation_team_active ON public.confirmation_team USING btree (active);
CREATE INDEX IF NOT EXISTS idx_confirmation_team_phone ON public.confirmation_team USING btree (phone);
CREATE INDEX IF NOT EXISTS contact_messages_created_at_idx ON public.contact_messages USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS contact_messages_status_idx ON public.contact_messages USING btree (status);
CREATE INDEX IF NOT EXISTS idx_courier_api_logs_courier_created ON public.courier_api_logs USING btree (courier_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_courier_stop_desks_lookup ON public.courier_stop_desks USING btree (courier_id, wilaya_code, is_active);
CREATE INDEX IF NOT EXISTS idx_tracking_events_order_id ON public.courier_tracking_events USING btree (order_id);
CREATE INDEX IF NOT EXISTS idx_tracking_events_tracking_code ON public.courier_tracking_events USING btree (tracking_code);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers USING btree (phone);
CREATE INDEX IF NOT EXISTS idx_inventory_sku ON public.inventory USING btree (sku);
CREATE INDEX IF NOT EXISTS idx_order_conversions_created_at ON public.order_conversions USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_conversions_order_id ON public.order_conversions USING btree (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items USING btree (order_id);
CREATE INDEX IF NOT EXISTS idx_status_history_created_at ON public.order_status_history USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_status_history_order_id ON public.order_status_history USING btree (order_id);
CREATE INDEX IF NOT EXISTS idx_order_timeline_events_created_at ON public.order_timeline_events USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_timeline_events_order_id ON public.order_timeline_events USING btree (order_id);
CREATE INDEX IF NOT EXISTS idx_orders_assigned_to ON public.orders USING btree (assigned_to) WHERE (assigned_to IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_fb_campaign_id ON public.orders USING btree (fb_campaign_id) WHERE (fb_campaign_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_orders_is_spam ON public.orders USING btree (is_spam) WHERE (is_spam = true);
CREATE INDEX IF NOT EXISTS idx_orders_order_id ON public.orders USING btree (order_id);
CREATE INDEX IF NOT EXISTS idx_orders_pack_id ON public.orders USING btree (pack_id) WHERE (pack_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders USING btree (phone);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders USING btree (status);
CREATE INDEX IF NOT EXISTS idx_orders_utm_campaign ON public.orders USING btree (utm_campaign) WHERE (utm_campaign IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_orders_wilaya ON public.orders USING btree (wilaya);
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products USING btree (slug);
CREATE INDEX IF NOT EXISTS idx_rate_limits_ip ON public.rate_limits USING btree (ip, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reconciliation_imports_courier ON public.reconciliation_imports USING btree (courier_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reconciliation_rows_import ON public.reconciliation_rows USING btree (import_id, resolution_status);
CREATE INDEX IF NOT EXISTS idx_reconciliation_rows_tracking ON public.reconciliation_rows USING btree (tracking_code) WHERE (tracking_code IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_risk_events_order_id ON public.risk_events USING btree (order_id);
CREATE INDEX IF NOT EXISTS idx_risk_events_phone ON public.risk_events USING btree (actor_phone);
CREATE INDEX IF NOT EXISTS idx_shipping_tariffs_active ON public.shipping_tariffs USING btree (active);
CREATE INDEX IF NOT EXISTS idx_shipping_tariffs_wilaya ON public.shipping_tariffs USING btree (wilaya_code);
CREATE INDEX IF NOT EXISTS idx_team_chat_messages_created_at ON public.team_chat_messages USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_team_chat_messages_order_id ON public.team_chat_messages USING btree (order_id) WHERE (order_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_watchlist_identifier ON public.watchlist USING btree (identifier);

-- ── 4. FUNCTIONS & TRIGGERS ──────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.touch_storefront_config()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
    new.updated_at = now();
    return new;
end;
$function$;

DROP TRIGGER IF EXISTS "storefront_config_touch" ON public."storefront_config";
CREATE TRIGGER storefront_config_touch BEFORE UPDATE ON public.storefront_config FOR EACH ROW EXECUTE FUNCTION public.touch_storefront_config();

-- ── 5. VIEWS (NONE IN SOURCE public SCHEMA) ──────────────────────────────────
-- (0 views found in public on whicjuopxnwhoxqgkrnf)

-- ── 6. RLS POLICIES ON SOURCE (COMMENTED FOR REVIEW — NOT APPLIED YET) ───────
-- abandoned_orders | Service role full access on abandoned_orders | ALL | roles=[service_role] | qual=true | with_check=true
-- ad_spend_snapshots | Service role full access on ad_spend_snapshots | ALL | roles=[service_role] | qual=true | with_check=true
-- admin_session_revocations | Service role full access on admin_session_revocations | ALL | roles=[service_role] | qual=true | with_check=true
-- audit_logs | Service role full access on audit_logs | ALL | roles=[service_role] | qual=true | with_check=true
-- confirmation_team | Service role full access on confirmation_team | ALL | roles=[service_role] | qual=true | with_check=true
-- courier_api_logs | Service role full access on courier_api_logs | ALL | roles=[service_role] | qual=true | with_check=true
-- courier_configurations | Service role full access on courier_configurations | ALL | roles=[service_role] | qual=true | with_check=true
-- courier_stop_desks | Service role full access on courier_stop_desks | ALL | roles=[service_role] | qual=true | with_check=true
-- courier_tracking_events | Service role full access on tracking events | ALL | roles=[service_role] | qual=true | with_check=true
-- customers | Service role full access on customers | ALL | roles=[service_role] | qual=true | with_check=true
-- inventory | Service role full access on inventory | ALL | roles=[service_role] | qual=true | with_check=true
-- order_conversions | Service role full access on order_conversions | ALL | roles=[service_role] | qual=true | with_check=true
-- order_items | Service role full access on order_items | ALL | roles=[service_role] | qual=true | with_check=true
-- order_status_history | Service role full access on status history | ALL | roles=[service_role] | qual=true | with_check=true
-- order_timeline_events | Service role full access on order_timeline_events | ALL | roles=[service_role] | qual=true | with_check=true
-- orders | Allow anon order insertion | INSERT | roles=[anon, authenticated] | qual=null | with_check=true
-- orders | Service role full access on orders | ALL | roles=[service_role] | qual=true | with_check=true
-- products | Allow public read active products | SELECT | roles=[public] | qual=(active = true) | with_check=null
-- products | Service role full access on products | ALL | roles=[service_role] | qual=true | with_check=true
-- rate_limits | Allow anon rate limit insert | INSERT | roles=[anon, authenticated] | qual=null | with_check=true
-- rate_limits | Allow anon rate limit select | SELECT | roles=[anon, authenticated] | qual=true | with_check=null
-- rate_limits | Service role full access on rate_limits | ALL | roles=[service_role] | qual=true | with_check=true
-- reconciliation_imports | Service role full access on reconciliation_imports | ALL | roles=[service_role] | qual=true | with_check=true
-- reconciliation_rows | Service role full access on reconciliation_rows | ALL | roles=[service_role] | qual=true | with_check=true
-- risk_events | Service role full access on risk_events | ALL | roles=[service_role] | qual=true | with_check=true
-- shipping_tariffs | Allow public read active tariffs | SELECT | roles=[anon, authenticated] | qual=(active = true) | with_check=null
-- shipping_tariffs | Service role full access on tariffs | ALL | roles=[service_role] | qual=true | with_check=true
-- site_settings | Service role full access on site_settings | ALL | roles=[service_role] | qual=true | with_check=true
-- team_chat_messages | Service role full access on team_chat_messages | ALL | roles=[service_role] | qual=true | with_check=true
-- watchlist | Service role full access on watchlist | ALL | roles=[service_role] | qual=true | with_check=true

COMMIT;
