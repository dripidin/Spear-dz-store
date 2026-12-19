# SPEAR DZ (`Spear-DZ-v2`) — Project Overview

> Generated strictly from the codebase at `e:\Websites On Line\Spear-DZ-v2`. No source code was modified.

---

## 1. Project Summary

**SPEAR DZ** (`Spear-DZ-v2`, package name `studio-admin`) is a Cash-on-Delivery (COD) ecommerce storefront and operations suite for a luxury tech & audio store in Algeria (supporting all 69 wilayas, domicile & stop-desk delivery, courier dispatch, parcel reconciliation, anti-spam risk scoring, Meta/TikTok ad attribution & profitability, and Telegram alerts).

### Main User Types

| User Type | Access Surface | Role / Capabilities |
| --- | --- | --- |
| **Customer (Public Visitor)** | `/`, `/shop`, `/pack1`, `/pack2`, `/pack3`, `/p/[slug]`, `/checkout`, `/checkout/confirmation`, `/about`, `/contact`, `/privacy`, `/terms` | Browse bundles/catalog, submit COD orders, request products, accept post-purchase upsells. |
| **Admin (Store Owner / Operator)** | `/dashboard/*` (guarded by `AdminSessionGate` + `orva_admin_session` cookie) | Manage orders, dispatch to couriers, reconcile Excel/courier payouts, manage products/categories/media/page-builder, inspect Meta CAPI & ad profitability, triage spam/risk, manage confirmation team, configure gateways & storefront themes. |
| **Confirmation Team Member (`confirmer`)** | `/confirm-desk/*` (guarded by `ConfirmDeskShell` + `orva_staff_session` cookie) | Sign in with staff username/password, claim and confirm pending orders, reveal customer phone numbers, log call outcomes, chat with admin, view logistics & reconciliation. |
| **External Webhooks / Cron / AI Agents** | `/api/couriers/webhook`, `/api/integrations/tiktok/webhook`, `/api/cron/reconcile-couriers`, `/api/telegram/pending-reminders`, `/api/mcp` | Automated carrier status updates, TikTok Lead Gen ingestion, scheduled courier reconciliation, Telegram pending-order reminders, and MCP/WebMCP agent discovery. |

### Tech Stack (Exact Versions from `package.json`)

| Category | Technology & Version |
| --- | --- |
| **Framework** | Next.js `^15.5.0` (App Router, `output: "standalone"` in prod, `trailingSlash: true`) |
| **Language** | TypeScript `^5.9.3`, React `^19.2.8`, React DOM `^19.2.8`, Node types `^22.20.1` |
| **Styling** | Tailwind CSS `^4.1.5` (`@tailwindcss/postcss` `^4.3.3`), `tw-animate-css` `^1.4.0`, `tailwind-merge` `^3.6.0`, `tailwind-variants` `^4.0.2`, `class-variance-authority` `^0.7.1`, `clsx` `^2.1.1` |
| **UI Libraries** | `shadcn` `^4.23.0` (`@shadcn/react` `^0.3.0`, style `base-nova`, RTL enabled, `@reui` registry), `@base-ui/react` `^1.8.0`, `lucide-react` `^1.68.0`, `simple-icons` `^16.28.0`, `motion` `^14.14.0`, `@animate-ui/react` `^2.4.6`, React Bits local components (`src/components/reactbits/`), `recharts` `^3.8.0`, `@tanstack/react-table` `^9.1.2`, `@tanstack/react-virtual` `^3.14.32`, `cmdk` `^1.1.1`, `embla-carousel-react` `^8.6.0`, `react-day-picker` `^10.0.1`, `input-otp` `^1.5.0`, `react-resizable-panels` `^4.12.3`, `@dnd-kit/core` `^6.3.1` / `@dnd-kit/sortable` `^10.0.0`, `@fullcalendar/react` `^7.0.2`, `d3-geo` `^3.1.1`, `topojson-client` `^3.1.0` |
| **Forms & Validation** | `react-hook-form` `^7.85.0`, `@hookform/resolvers` `^5.9.1`, `zod` `^4.6.6` |
| **State Management** | `zustand` `^5.0.15` (preferences store & page builder store) + React Context (`AdminSessionGate`, `ConfirmDeskSession`, `EcommerceOverviewContext`, `AdminLocaleProvider`) |
| **Data Fetching** | Native `fetch` / `orvaFetch` wrapper, Next.js Server Components (`unstable_cache` / `react.cache`), Next.js Server Actions (`src/app/actions/`), Server-Sent Events (`/api/orders/stream`) |
| **Authentication** | Custom HMAC-SHA256 signed cookies (`orva_admin_session` for admins via `src/lib/auth/admin-auth.ts`, `orva_staff_session` for confirmers via `src/lib/auth/staff-auth.ts`) with CSRF origin checks and DB-backed revocation |
| **Database / Storage** | Supabase PostgreSQL via `@supabase/supabase-js` `^2.120.1` (`src/lib/db/supabase.ts`), Supabase Storage bucket `product-images` (with local `public/uploads/` fallback). Note: `pg` `^8.23.1`, `@electric-sql/pglite` `^0.5.15`, and legacy `mysql2` `^3.26.0` remain in `package.json` (used for migration validation tests or legacy compatibility). |
| **Payments** | Cash on Delivery (`COD`, currency `DZD`) only — no online payment gateway SDK (Stripe/PayPal/etc.) is installed. |
| **Hosting & Analytics Config** | `.vercel/` directory present, `@vercel/analytics` `^2.0.1` mounted in `src/app/layout.tsx`, `next.config.mjs` configured for `output: "standalone"` (supports Vercel or Node standalone deployment). |
| **Linting / Formatting / Utilities** | `@biomejs/biome` `^2.5.10`, `husky` `^9.1.7`, `xlsx` `^0.18.5`, `date-fns` `^4.4.0`, `imapflow` `^2.11.0`, `mailparser` `^3.15.0`, `dotenv` `^18.0.10` |

---

## 2. Folder Structure

```text
Spear-DZ-v2/
├── docs/                           # Project documentation (including this overview)
├── migrations/                     # Historical PostgreSQL migrations (initial schema through fbc column)
├── supabase/
│   └── migrations/                 # Authoritative SPEAR DZ v2 non-destructive Supabase bridge SQL
├── public/                         # Static assets (product images, favicons, brand media, llms.txt)
├── scripts/                        # Standalone operational & migration scripts (e.g., migrate-speardz-data.mjs)
├── tests/                          # Unit, integration, security, reconciliation, and E2E test suites
├── src/
│   ├── app/
│   │   ├── (storefront)/           # Public customer storefront routes (home, shop, packs, checkout, legal)
│   │   ├── (main)/
│   │   │   ├── auth/               # Template login/register pages (v1 & v2) and shared auth form components
│   │   │   ├── dashboard/          # Admin dashboard pages, shell layout, session gate, and feature modules
│   │   │   └── unauthorized/       # Unauthorized access fallback page
│   │   ├── confirm-desk/           # Dedicated confirmation team workspace (login, orders, logistics, reconciliation)
│   │   ├── actions/                # Next.js Server Actions (checkout, reroute, settings, AI agent)
│   │   └── api/                    # Next.js App Router API route handlers (auth, orders, couriers, Meta/TikTok, etc.)
│   ├── components/                 # Reusable UI primitives (ui, reui, affectui, reactbits) & domain components
│   ├── config/                     # Static app metadata config (app-config.ts)
│   ├── data/                       # Static/fallback datasets (SPEAR DZ packs, GeoAlgeria map data, fallback orders)
│   ├── hooks/                      # Custom React hooks
│   ├── lib/                        # Core business logic (db, auth, couriers, settings, meta/tiktok, risk, seo, i18n)
│   ├── navigation/                 # Admin sidebar navigation configuration
│   ├── scripts/                    # Client boot scripts (ThemeBootScript) and preset generators
│   ├── server/                     # Server-side cookie/preference helper actions
│   ├── stores/                     # Zustand global state stores (UI preferences)
│   └── styles/                     # Theme preset CSS files (brutalist, soft-pop, tangerine)
├── next.config.mjs                 # Next.js configuration (standalone build, images, headers, redirects)
├── components.json                 # shadcn/ui & @reui registry configuration (base-nova, RTL)
├── biome.json                      # Biome linter and formatter configuration
├── package.json                    # Dependencies and npm scripts
└── tsconfig.json                   # TypeScript compiler configuration
```

---

## 3. Routes and Pages

### Public Storefront Routes (`src/app/(storefront)/`)

| Route | File | Access | Purpose |
| --- | --- | --- | --- |
| `/` | `src/app/(storefront)/page.tsx` | Public | Storefront home page; renders default `spear_cupertino` hero showcase (`PACK1`) or `ecodrip` / `ecodrip_simple` catalog home. |
| `/shop` | `src/app/(storefront)/shop/page.tsx` | Public | Full product catalog with category filtering and search (`?q=`). |
| `/pack1`, `/pack2`, `/pack3` | `src/app/(storefront)/pack1/page.tsx`, `pack2/page.tsx`, `pack3/page.tsx` | Public | Dedicated landing pages for the 3 core SPEAR DZ offers with embedded COD checkout. |
| `/p/[slug]` | `src/app/(storefront)/p/[slug]/page.tsx` | Public | Dynamic product landing page resolved by product slug from Supabase/fallback catalog. |
| `/checkout` | `src/app/(storefront)/checkout/page.tsx` | Public | Standalone COD checkout page. |
| `/checkout/confirmation` | `src/app/(storefront)/checkout/confirmation/page.tsx` | Public | Post-order confirmation receipt, order summary, and optional one-click upsell offer. |
| `/about` | `src/app/(storefront)/about/page.tsx` | Public | About SPEAR DZ store information page. |
| `/contact` | `src/app/(storefront)/contact/page.tsx` | Public | Contact page with customer service links and product inquiry form. |
| `/privacy` | `src/app/(storefront)/privacy/page.tsx` | Public | Privacy policy legal document. |
| `/terms` | `src/app/(storefront)/terms/page.tsx` | Public | Terms and conditions legal document. |

### Auth & Utility Routes (`src/app/(main)/`)

| Route | File | Access | Purpose |
| --- | --- | --- | --- |
| `/auth/v1/login` | `src/app/(main)/auth/v1/login/page.tsx` | Public | Legacy v1 split-screen template login page (renders `LoginForm` + `GoogleButton`). |
| `/auth/v1/register` | `src/app/(main)/auth/v1/register/page.tsx` | Public | Legacy v1 template registration page (renders `RegisterForm`). |
| `/auth/v2/login` | `src/app/(main)/auth/v2/login/page.tsx` | Public | Refactored minimal single-column dark login page with SPEAR DZ branding and React Bits (`LightRays`, `BlurText`, `Magnet`). |
| `/auth/v2/register` | `src/app/(main)/auth/v2/register/page.tsx` | Public | Template registration page under v2 dark layout. |
| `/unauthorized` | `src/app/(main)/unauthorized/page.tsx` | Public | Unauthorized access notice page. |

### Admin Dashboard Routes (`src/app/(main)/dashboard/`)

All `/dashboard/*` routes are wrapped by `src/app/(main)/dashboard/layout.tsx` -> `<AdminSessionGate>`, which requires a valid `orva_admin_session` HTTP-only cookie (or explicit localhost dev demo session when allowed).

| Route | File | Access | Purpose |
| --- | --- | --- | --- |
| `/dashboard` | `src/app/(main)/dashboard/page.tsx` | Protected (Admin) | Redirects/lands on primary dashboard view. |
| `/dashboard/ecommerce` | `src/app/(main)/dashboard/ecommerce/page.tsx` | Protected (Admin) | Main store overview KPIs, charts, and order summary metrics. |
| `/dashboard/orders` | `src/app/(main)/dashboard/orders/page.tsx` | Protected (Admin) | Full order management table, drawer details, status updates, item editing, and courier push dialog. |
| `/dashboard/products` | `src/app/(main)/dashboard/products/page.tsx` | Protected (Admin) | Product CRUD, variants, stock, pricing, shipping policies, and COGS (`product_private`). |
| `/dashboard/products/demand` | `src/app/(main)/dashboard/products/demand/page.tsx` | Protected (Admin) | Product demand & GeoAlgeria wilaya demand analytics. |
| `/dashboard/products/designer` | `src/app/(main)/dashboard/products/designer/page.tsx` | Protected (Admin) | Visual drag-and-drop landing page builder for products. |
| `/dashboard/products/pages` | `src/app/(main)/dashboard/products/pages/page.tsx` | Protected (Admin) | Storefront CMS/product page list and publishing manager. |
| `/dashboard/categories` | `src/app/(main)/dashboard/categories/page.tsx` | Protected (Admin) | Hierarchical product categories CRUD, reordering, and AI category suggestions. |
| `/dashboard/logistics` | `src/app/(main)/dashboard/logistics/page.tsx` | Protected (Admin) | Courier configurations, 69-wilaya tariff/coverage matrix, Algiers (`16`) origin hub settings, and interactive Algeria demand map. |
| `/dashboard/customers-delivery` | `src/app/(main)/dashboard/customers-delivery/page.tsx` | Protected (Admin) | Customer directory, delivery history, and delivery performance analytics. |
| `/dashboard/reconciliation` | `src/app/(main)/dashboard/reconciliation/page.tsx` | Protected (Admin) | Excel & courier COD payout reconciliation workspace with AI discrepancy summaries. |
| `/dashboard/profitability` | `src/app/(main)/dashboard/profitability/page.tsx` | Protected (Admin) | Meta Ads campaign linking, ROAS/CPA calculation, COGS, and net profit reporting. |
| `/dashboard/analytics` | `src/app/(main)/dashboard/analytics/page.tsx` | Protected (Admin) | Conversion funnel, theme template conversion summary, and attribution analytics. |
| `/dashboard/spams` | `src/app/(main)/dashboard/spams/page.tsx` | Protected (Admin) | Behavioral anti-spam quarantine queue, AI risk verdicts, and customer trust management. |
| `/dashboard/confirm` | `src/app/(main)/dashboard/confirm/page.tsx` | Protected (Admin) | Admin view of confirmation team members, performance, and team chat. |
| `/dashboard/media` | `src/app/(main)/dashboard/media/page.tsx` | Protected (Admin) | Media library backed by Supabase Storage (`product-images`) and AI Image Studio. |
| `/dashboard/requests` | `src/app/(main)/dashboard/requests/page.tsx` | Protected (Admin) | Customer product requests inbox and abandoned cart recovery list. |
| `/dashboard/top-products` | `src/app/(main)/dashboard/top-products/page.tsx` | Protected (Admin) | Top-selling products summary view. |
| `/dashboard/top-products-all` | `src/app/(main)/dashboard/top-products-all/page.tsx` | Protected (Admin) | Extended top products breakdown. |
| `/dashboard/settings` | `src/app/(main)/dashboard/settings/page.tsx` | Protected (Admin) | Unified settings & gateways hub (general store info, storefront theme selector, Telegram Bot + Test Alert, Meta Pixel/CAPI + live preview, TikTok, Couriers, WhatsApp, Gemini AI, Webhooks). |

### Confirmation Desk Routes (`src/app/confirm-desk/`)

Wrapped by `src/app/confirm-desk/layout.tsx` -> `<ConfirmDeskShell>` (`orva_staff_session` cookie).

| Route | File | Access | Purpose |
| --- | --- | --- | --- |
| `/confirm-desk/login` | `src/app/confirm-desk/login/page.tsx` | Public | Staff username/password sign-in (`TeamLoginForm`). |
| `/confirm-desk/logout` | `src/app/confirm-desk/logout/page.tsx` | Protected (Staff) | Signs out staff member and clears `orva_staff_session`. |
| `/confirm-desk` | `src/app/confirm-desk/page.tsx` | Protected (Staff) | Confirmation desk workspace home. |
| `/confirm-desk/orders` | `src/app/confirm-desk/orders/page.tsx` | Protected (Staff) | Order confirmation queue with phone reveal and outcome logging. |
| `/confirm-desk/logistics` | `src/app/confirm-desk/logistics/page.tsx` | Protected (Staff) | Staff logistics and shipment tracking view. |
| `/confirm-desk/delivery` | `src/app/confirm-desk/delivery/page.tsx` | Protected (Staff) | Redirects to `/confirm-desk/logistics/` (configured in `next.config.mjs`). |
| `/confirm-desk/reconciliation` | `src/app/confirm-desk/reconciliation/page.tsx` | Protected (Staff) | Staff parcel reconciliation view. |
| `/confirm-desk/account` | `src/app/confirm-desk/account/page.tsx` | Protected (Staff) | Staff account profile and session info. |

---

## 4. Authentication Flow

This codebase contains **three distinct auth surfaces** — two active production auth systems and one template UI flow:

### A. Admin Authentication (Active — `/dashboard/*`)
- **Method & Library:** Custom password-based authentication with HMAC-SHA256 signed tokens (`src/lib/auth/admin-auth.ts`), validated via timing-safe comparison against `ADMIN_PASSWORD` (or `ORVA_ADMIN_PASSWORD`).
- **Session Storage:** HTTP-only, `SameSite=Lax`, 24-hour cookie named `orva_admin_session`. Revoked session IDs (`sid`) are stored durably in `public.admin_session_revocations` (with in-memory cache).
- **Route Guarding:**
  - `src/middleware.ts` does **not** enforce auth redirects; it applies security headers, TikTok domain verification rewrites, and Markdown content negotiation.
  - UI routes under `/dashboard/*` are guarded client-side by `AdminSessionGate` (`src/app/(main)/dashboard/_components/admin-session-gate.tsx`) inside `src/app/(main)/dashboard/layout.tsx`.
  - Every admin API route enforces `verifyAdminSessionOrLocalDevDemo(request)` (or `verifyAdminSession(request)`), which validates CSRF `Origin`/`Referer` on mutations, verifies the HMAC signature & expiry, and checks `admin_session_revocations`.
- **Step-by-step Login Flow (Admin Gate):**
  1. Opening `/dashboard/*` mounts `AdminSessionGate`, which sends `POST /api/auth/` with `{ action: "session" }`.
  2. If `401`, `AdminSessionGate` renders the password gate card.
  3. Entering the password and submitting calls `POST /api/auth/` with `{ action: "login", password }` (rate-limited per IP).
  4. `src/app/api/auth/route.ts` verifies the password via `isValidPassword()`, generates a signed token (`generateSessionToken()`), and sets the `orva_admin_session` HTTP-only cookie.
  5. `AdminSessionGate` transitions state from `"signed-out"` to `"signed-in"` and renders the dashboard children in place (no route redirect needed).

### B. Confirmation Team Authentication (Active — `/confirm-desk/*`)
- **Method & Library:** Username + password verified against `public.confirmation_members` (`src/lib/auth/staff-auth.ts`, domain-separated HMAC-SHA256 tokens prefixed with `orva_staff_v1.`).
- **Session Storage:** HTTP-only 12-hour cookie named `orva_staff_session`, with revocations tracked in `public.confirmation_session_revocations` and per-member `tokens_valid_after`.
- **Step-by-step Login Flow:**
  1. Staff member submits `TeamLoginForm` (`src/app/confirm-desk/_components/team-login-form.tsx`) at `/confirm-desk/login`.
  2. Sends `POST /api/team/confirmation/` with `{ actor: "staff", action: "login", username, password }`.
  3. On success, server sets `orva_staff_session` cookie and returns `{ success: true, member }`.
  4. Client calls `setSignedIn(json.member)` and redirects via `router.replace(safeTeamNext(searchParams.get("next")))` (defaults to `/confirm-desk`).

### C. Template Auth Pages (`/auth/v2/login`, `/auth/v1/login`, `/auth/v2/register`, `/auth/v1/register`)
- **What happens when the Login button is clicked on `/auth/v2/login`:**
  1. `LoginForm` (`src/app/(main)/auth/_components/login-form.tsx`) runs `react-hook-form` with `zodResolver(formSchema)` validating `email` (valid email format) and `password` (minimum 6 characters).
  2. If validation passes, `onSubmit` executes and calls `toast.add({ title: "Login form submitted", description: "Email: ..." })`.
  3. **No API call is made and no redirect occurs.** The same applies to `RegisterForm` (`src/app/(main)/auth/_components/register-form.tsx`). These routes are UI starter templates not yet wired to `/api/auth` or Supabase Auth.

---

## 5. Data Model / Database Schema

The application connects directly to **Supabase PostgreSQL** via `@supabase/supabase-js` (`src/lib/db/supabase.ts`) using the service role key on the server. Schema is managed via SQL migrations in `migrations/` (base schema) and `supabase/migrations/20261217_speardz_orvastore_full_bridge.sql` (authoritative SPEAR DZ v2 bridge). Row-Level Security (RLS) is enabled across all tables with `service_role` full access and selective public `SELECT` policies for catalog/fees.

### Core Tables

| Table | Key Fields & Types | Constraints / Defaults / Notes |
| --- | --- | --- |
| `categories` | `id` UUID PK, `name` TEXT (req, unique), `slug` TEXT (req, unique), `description` TEXT, `parent_id` UUID (FK `categories.id`), `icon_name` TEXT (`'folder-tree'`), `display_order` INT (`0`), `active` BOOL (`true`), `created_at`/`updated_at` TIMESTAMPTZ | Hierarchical self-referential category tree; public read when `active = true`. |
| `collections` | `id` UUID PK, `name` TEXT (req, unique), `slug` TEXT (req, unique), `description` TEXT, `display_order` INT (`0`), `active` BOOL (`true`), `created_at`/`updated_at` TIMESTAMPTZ | Product grouping collections. |
| `products` | `id` UUID PK, `name` TEXT (req), `name_fr` TEXT, `slug` TEXT (req, unique), `sku` TEXT (unique where not null), `short_description` TEXT, `description` TEXT, `category_id` UUID (FK `categories.id`), `base_price` NUMERIC (req, `>=0`), `original_price` NUMERIC, `savings` NUMERIC (`0`), `currency` TEXT (`'DZD'`), `status` TEXT (`'PUBLISHED'`), `is_featured` BOOL (`true`), `stock_quantity` INT (`50`), `story` TEXT, `metadata` JSONB (`'{}'`) | Core catalog table; `metadata` stores landing layout, highlights, shipping policy, variant offers, and custom fields. |
| `product_collections` | `product_id` UUID (FK `products.id`), `collection_id` UUID (FK `collections.id`) | Composite PK `(product_id, collection_id)`. |
| `variants` | `id` UUID PK, `product_id` UUID (req, FK `products.id`), `label` TEXT (req), `sku` TEXT, `price_override` NUMERIC (`>=0`), `stock` INT (`0`, `>=0`), `is_available` BOOL (`true`) | Product variants; public read when `is_available = true`. |
| `product_media` | `id` UUID PK, `product_id` UUID (FK `products.id`), `variant_id` UUID (FK `variants.id`), `url` TEXT (req), `role` TEXT (`'GALLERY'`), `sort_order` INT (`0`), `alt` TEXT, `is_archived` BOOL (`false`) | Stores Supabase Storage / local URLs; public read when `is_archived = false`. |
| `product_private` | `product_id` UUID PK (FK `products.id`), `purchase_cost` NUMERIC (req, `0`, `>=0`), `marketing_cost_per_order` NUMERIC (req, `0`, `>=0`), `updated_at` TIMESTAMPTZ | Confidential COGS & per-order marketing cost (service-role only). |
| `product_requests` | `id` UUID PK, `customer_name` TEXT (req), `phone` TEXT, `wilaya` TEXT, `product_wanted` TEXT (req), `message` TEXT, `is_read` BOOL (`false`), `created_at` TIMESTAMPTZ | Storefront customer product requests. |
| `customers` | `id` UUID PK, `name` TEXT (req), `full_name` TEXT, `phone` TEXT (req), `phone_normalized` TEXT, `phone2`/`secondary_phone` TEXT, `email` TEXT, `wilaya` TEXT, `commune` TEXT, `address` TEXT, `orders_count` INT (`1`), `successful_deliveries` INT (`0`), `returned_orders` INT (`0`), `total_spent` NUMERIC (`0`) | Customer profiles aggregated from orders. |
| `customer_risk_profiles` | `id` UUID PK, `phone_normalized` TEXT (req, unique), `last_device_id` TEXT, `last_ip_hash` TEXT, `trust_status` TEXT (`'NEUTRAL'`, check `NEUTRAL`/`TRUSTED_BUYER`/`WATCHLIST`/`BLOCKED`), `delivered_count`/`returned_count`/`cancelled_count`/`spam_count` INT (`0`), `last_delivered_at` TIMESTAMPTZ, `notes` TEXT | Anti-spam & repeat-return risk intelligence per phone/device. |
| `orders` | `id` UUID PK, `order_id` TEXT (req, unique), `order_number` TEXT (req, unique), `customer_id` UUID (FK `customers.id`), `customer_name`/`full_name` TEXT, `customer_phone`/`phone` TEXT, `customer_phone2` TEXT, `wilaya_code` INT (`1..69`), `wilaya_name`/`commune_name` TEXT, `delivery_method` TEXT (`'DOMICILE'`/`'STOP_DESK'`), `delivery_address` TEXT, `origin_hub` TEXT (`'ALGIERS_16'`), `pack_id` TEXT, `product_name`/`product_title` TEXT, `quantity` INT (`1`), `subtotal`/`delivery_fee`/`total`/`total_payable` NUMERIC (`0`), `currency` TEXT (`'DZD'`), `status` TEXT (`'pending'`), `payment_method` TEXT (`'COD'`), `payment_status` TEXT (`'UNPAID'`), `courier_id`/`courier_provider` TEXT (`'manual'`), `redex_tracking_id`/`tracking_code` TEXT, `fbclid`/`fbc`/`fbp` TEXT, `risk_score` NUMERIC, `risk_level`/`risk_decision` TEXT, `behavioral_signals` JSONB, `ai_risk_verdict` TEXT, `idempotency_key` TEXT (unique), `payload_hash` TEXT, `conversion_archived` BOOL (`false`), `metadata` JSONB | Trigger `trg_sync_orders_dual_columns` keeps legacy Spear-dz and Orvastore dual columns synchronized on every insert/update. |
| `order_items` | `id` UUID PK, `order_id` TEXT (req, FK `orders.order_id`), `product_id` UUID (FK `products.id`), `variant_id` UUID (FK `variants.id`), `pack_id` TEXT, `product_name_snapshot` TEXT (req), `variant_label_snapshot` TEXT, `unit_price` NUMERIC (req), `quantity` INT (req, `>0`), `line_total` NUMERIC (req) | Line-item snapshots per order. |
| `deliveries` | `id` UUID PK, `order_id` TEXT (req, FK `orders.order_id`), `provider` TEXT (`'REDEX'`), `tracking_number` TEXT (req, unique), `tracking_url` TEXT, `status` TEXT (`'CREATED'`), `carrier_status` TEXT, `carrier_status_ar` TEXT, `raw_response` JSONB | Dispatched carrier parcels. |
| `order_timeline_events` | `id` UUID PK, `order_id` TEXT (req, FK `orders.order_id`), `event_type` TEXT (`'STATUS_CHANGE'`), `title` TEXT (req), `description` TEXT, `actor` TEXT (`'SYSTEM'`), `created_at` TIMESTAMPTZ | Audit timeline per order. |
| `order_conversions` | `id` UUID PK, `order_id` TEXT, `timestamp_utc` TIMESTAMPTZ, `operator` TEXT (`'Admin'`), `previous_*`/`new_*` fields (name, phone, wilaya, commune, delivery_type, shipping_fee, total), `formatted_courier_note` TEXT, `courier_tracking_code` TEXT | History of order reroutes and edits. |
| `delivery_validation_reconciliations` | `id` UUID PK, `operation_id` TEXT (req, unique), `tracking_code` TEXT (req), `order_id` TEXT (req), `carrier_provider` TEXT, `reconciliation_state` TEXT (`'PENDING_CARRIER'`), `carrier_accepted` BOOL (`false`), `retry_count` INT (`0`), `lease_token` TEXT, `lease_expires_at` TIMESTAMPTZ | Durable outbox/lease table for carrier validation reconciliation. |
| `cod_reconciliations` | `id` UUID PK, `order_id` TEXT (req, unique), `expected_amount`/`collected_amount`/`difference` NUMERIC (`0`), `status` TEXT (`'PENDING'`), `reconciled_at` TIMESTAMPTZ, `reconciled_by` TEXT, `notes` TEXT | COD cash collection reconciliation per order. |
| `delivery_fees` | `wilaya_id` INT, `service_type` TEXT (`'ecotrack'`), `tarif_domicile`/`tarif_stopdesk`/`tarif_retour`/`tarif_pickup`/`tarif_echange` NUMERIC (`0`), `synced_at` TIMESTAMPTZ | Composite PK `(wilaya_id, service_type)`; public read enabled. |
| `courier_configurations` | `id` TEXT PK, `name`/`name_ar` TEXT (req), `family` TEXT (`yalidine`/`procolis`/`ecotrack`/`maystro`), `base_url` TEXT (req), `is_active`/`is_default` BOOL, `supports_stop_desk` BOOL, `api_key`/`api_token`/`api_secret`/`webhook_secret` TEXT (AES-256-GCM encrypted), `origin_hub` TEXT, `store_identifiers` JSONB, `config` JSONB | Per-courier credentials, origin hub, and sync settings. |
| `courier_wilaya_coverage` | `courier_id` TEXT, `wilaya_code` INT (`1..69`), `is_active`/`home_enabled`/`stop_desk_enabled` BOOL, `tarif_*` NUMERIC, `mapped_carrier_wilaya_code` INT, `source` TEXT | Composite PK `(courier_id, wilaya_code)`. |
| `reconciliation_imports` & `reconciliation_rows` | Import metadata (`file_role`, `period_start`/`end`, `store_only`, `courier_only`, `comparison_vs_previous`, `notification_level`) and parsed rows (`reference`, `wilaya_code`, `courier_status`, `financial_status`, `is_store_owned_return`) | Excel & carrier export reconciliation batches. |
| `ai_uploaded_files` | `id` UUID PK, `file_name`/`file_hash` TEXT (req), `mime_type` TEXT, `file_size_bytes` INT, `file_role` TEXT, `courier_id` TEXT, `row_count` INT, `order_keys`/`parsed_summary`/`accounting_snapshot`/`diff_vs_previous` JSONB | Files uploaded to the AI reconciliation/accounting agent. |
| `product_campaign_links` | `id` UUID PK, `product_id` UUID (req, FK `products.id`), `campaign_key` TEXT (req), `campaign_id`/`adset_id`/`ad_id` TEXT, `cost_mode` TEXT (`'meta_live_cpa'`), `campaign_spend_usd`/`dzd` NUMERIC, `exchange_rate_dzd` NUMERIC (`245`), `computed_cpa_dzd` NUMERIC, `allocation_weight` NUMERIC (`1.0`), `is_primary`/`enabled` BOOL | Unique `(product_id, campaign_key)`; links Meta ad campaigns to products for profitability. |
| `meta_conversion_events` | `id` UUID PK, `event_name`/`event_id`/`pixel_id` TEXT (req), `order_id` TEXT, `action_source` TEXT (`'website'`), `event_time` BIGINT (req), `user_data`/`custom_data` JSONB, `status` TEXT (`'PENDING'`), `attempt_count` INT (`0`), `max_attempts` INT (`8`), `next_attempt_at` TIMESTAMPTZ, `meta_fbtrace_id` TEXT, `sent_at` TIMESTAMPTZ | Durable Meta CAPI outbox with unique `(event_name, event_id)` deduplication. |
| `abandoned_orders` | `store_id` TEXT (`'spear_dz'`), `draft_key` TEXT, `customer_name`/`customer_phone` TEXT, `wilaya_code` INT (`16`), `pack_id`/`variant_label` TEXT, `estimated_total_dzd` INT, `recovered_order_id` TEXT, `utm_campaign` TEXT | Unique `(store_id, draft_key)` where `draft_key IS NOT NULL`. |
| `confirmation_members` | `id` TEXT PK, `store_id` TEXT (`'spear_dz'`), `name` TEXT (req), `username` TEXT (req, unique), `password_hash` TEXT (req), `active` BOOL (`true`), `tokens_valid_after` BIGINT | Confirmation team accounts. |
| `confirmation_phone_reveals`, `confirmation_outcomes`, `confirmation_messages`, `confirmation_session_revocations` | Staff audit logs for revealed phones `(order_id, member_id)` PK, call outcomes (`order_id` PK), admin-staff chat messages (`id` PK), and revoked staff session IDs (`sid` PK). | Confirmation desk workflow & security tables. |
| `admin_session_revocations` & `audit_logs` | Revoked admin session IDs (`expires_at` indexed) and system audit log (`entity_type`, `entity_id`, `action`, `actor`, `details` JSONB). | Admin security & auditing. |
| `site_settings` | Singleton row (`id`), `brand_name` (`'SPEAR DZ'`), `origin_hub_wilaya_name` (`'Alger'`), `meta_pixel_id`, `meta_capi_token`, `meta_usd_to_dzd_rate` (`245`), `telegram_bot_token`, `telegram_chat_id`, `telegram_alerts_enabled`, `active_courier_provider`, `delivery_settings` JSONB, `integrations` JSONB, `localization` JSONB, `reassurance_pillars` JSONB | Central store & integration configuration (with `public_site_settings` view). |

### Entity Relationship Diagram

```mermaid
erDiagram
    categories ||--o{ categories : "parent_id"
    categories ||--o{ products : "category_id"
    products ||--o{ variants : "product_id"
    products ||--o{ product_media : "product_id"
    variants ||--o{ product_media : "variant_id"
    products ||--|| product_private : "product_id"
    products ||--o{ product_collections : "product_id"
    collections ||--o{ product_collections : "collection_id"
    products ||--o{ product_campaign_links : "product_id"

    customers ||--o{ orders : "customer_id"
    orders ||--o{ order_items : "order_id"
    products ||--o{ order_items : "product_id"
    variants ||--o{ order_items : "variant_id"
    orders ||--o{ deliveries : "order_id"
    orders ||--o{ order_timeline_events : "order_id"
    orders ||--o{ order_conversions : "order_id"
    orders ||--o| cod_reconciliations : "order_id"
    orders ||--o{ meta_conversion_events : "order_id"

    confirmation_members ||--o{ confirmation_phone_reveals : "member_id"
    confirmation_members ||--o{ confirmation_outcomes : "member_id"
    confirmation_members ||--o{ confirmation_messages : "member_id"
    courier_configurations ||--o{ courier_wilaya_coverage : "courier_id"
```

---

## 6. API Endpoints & Server Actions

### Server Actions (`"use server"`)

| File | Exported Actions | Auth | Purpose |
| --- | --- | --- | --- |
| `src/app/actions/checkout.ts` | `submitCodOrderAction` | Public | Validates COD order, computes authoritative delivery fee, scores behavioral risk, writes order & items to Supabase, dispatches Telegram alert, and enqueues Meta CAPI `Lead` event. |
| `src/app/actions/reroute.ts` | `rerouteOrderAction` | Admin | Updates order wilaya/commune/delivery method, recalculates fee, logs `order_conversions`. |
| `src/app/actions/settings.ts` | `saveSettingsAction`, `getAdminSettingsAction`, `testTelegramNotificationAction`, `testTelegramAlertAction`, `testCourierConnectionAction`, `deleteRedexTokenAction`, `deleteGeminiApiKeyAction`, `deleteVercelTokenAction`, `deleteMetaCapiTokenAction`, `getMediaSettingsAction`, `saveMediaSettingsAction` | Admin | Server-action wrappers around `src/lib/settings/server.ts`. |
| `src/app/actions/ai-agent.ts` | `getDashboardSettingsFallbackAction`, `mutateDashboardSettingsFallbackAction`, `probeAiChatConnectionFallbackAction`, `sendAiChatMessageFallbackAction` | Admin | Fallback server actions for AI chat and dashboard settings. |
| `src/server/server-actions.ts` | `getValueFromCookie`, `setValueToCookie`, `getPreference` | Public (Cookie) | Reads/writes UI layout preference cookies (`sidebar_variant`, `sidebar_collapsible`, etc.). |

### API Routes (`src/app/api/`)

| Path | Methods | Auth | Purpose & Key Input/Output | File |
| --- | --- | --- | --- | --- |
| `/api/auth` | `GET`, `POST` | Public (`login`) / Admin (`GET`, `session`, `logout`) | Admin session check, password login (`{ action: "login", password }` -> sets `orva_admin_session`), and logout. | `src/app/api/auth/route.ts` |
| `/api/admin-settings` | `GET`, `POST` | Admin | Reads masked settings (`telegram`, `metaPixel`, `store`, `couriers`, `geminiAi`, etc.); `POST` handles `save`, `test`, `test_telegram`, `delete`, and `upload_logo`. | `src/app/api/admin-settings/route.ts` |
| `/api/store-branding` | `GET` | Public | Returns public store branding (`logoUrl`, `brandName`, `themeTemplate`, `language`). | `src/app/api/store-branding/route.ts` |
| `/api/store-products` | `GET`, `POST` | Public (`GET` published) / Admin (`POST`) | Lists products or creates a new product with variants/media/COGS. | `src/app/api/store-products/route.ts` |
| `/api/store-products/[id]` | `GET`, `PATCH`, `DELETE` | Admin | Fetch, update, or archive/delete a single product. | `src/app/api/store-products/[id]/route.ts` |
| `/api/store-products/design-landing` | `POST` | Admin | Saves or AI-generates landing page blocks for a product. | `src/app/api/store-products/design-landing/route.ts` |
| `/api/store-products/generate-copy` | `POST` | Admin | Generates Arabic/French product copy via Gemini AI. | `src/app/api/store-products/generate-copy/route.ts` |
| `/api/store-products/image-studio` | `POST` | Admin | AI product image generation/editing endpoint. | `src/app/api/store-products/image-studio/route.ts` |
| `/api/store-products/inventory` | `GET`, `POST` | Admin | Reads or adjusts product/variant stock inventory. | `src/app/api/store-products/inventory/route.ts` |
| `/api/store-products/upload` | `POST` | Admin | Uploads product images to Supabase Storage (`product-images`) or local fallback. | `src/app/api/store-products/upload/route.ts` |
| `/api/store-publish` | `GET`, `POST` | Admin | Revalidates and publishes storefront catalog/theme changes. | `src/app/api/store-publish/route.ts` |
| `/api/product-categories` | `GET`, `POST` | Public (`GET`) / Admin (`POST`) | Lists active categories or creates a category. | `src/app/api/product-categories/route.ts` |
| `/api/product-categories/[id]` | `PATCH`, `DELETE` | Admin | Updates or deletes a category by ID. | `src/app/api/product-categories/[id]/route.ts` |
| `/api/product-categories/apply` | `POST` | Admin | Bulk assigns categories to products via `assign_product_categories` RPC. | `src/app/api/product-categories/apply/route.ts` |
| `/api/product-categories/reorder` | `POST` | Admin | Updates category `display_order`. | `src/app/api/product-categories/reorder/route.ts` |
| `/api/product-categories/suggest` | `POST` | Admin | AI-assisted category suggestion for products. | `src/app/api/product-categories/suggest/route.ts` |
| `/api/delivery` | `GET`, `POST`, `DELETE` | Admin (some staff actions) | Core OMS order operations (`get_all_orders`, status transitions, push parcel to courier, edit customer name/items, cancel/delete). | `src/app/api/delivery/route.ts` |
| `/api/delivery-fees` | `GET`, `POST` | Public (`GET`) / Admin (`POST`) | Reads 69-wilaya delivery tariffs or saves custom fee overrides. | `src/app/api/delivery-fees/route.ts` |
| `/api/delivery-coverage` | `GET` | Public | Returns active wilaya coverage (home & stop-desk availability). | `src/app/api/delivery-coverage/route.ts` |
| `/api/delivery-communes` | `GET` | Public | Returns communes for a given `wilaya_id`. | `src/app/api/delivery-communes/route.ts` |
| `/api/delivery-offices` | `GET` | Public | Returns stop-desk offices for a given wilaya/courier. | `src/app/api/delivery-offices/route.ts` |
| `/api/couriers` | `GET`, `POST` | Admin | Lists configured couriers or adds/tests a courier provider. | `src/app/api/couriers/route.ts` |
| `/api/couriers/[courierId]` | `GET`, `PATCH`, `POST`, `DELETE` | Admin | Manages a specific courier adapter (EcoTrack/Redex, Yalidine, ZR Express, Maystro, Noest). | `src/app/api/couriers/[courierId]/route.ts` |
| `/api/couriers/[courierId]/config` | `GET`, `POST`, `PATCH` | Admin | Reads or updates encrypted credentials & origin hub for a courier. | `src/app/api/couriers/[courierId]/config/route.ts` |
| `/api/couriers/[courierId]/products` | `GET` | Admin | Fetches carrier-side product/parcel catalog if supported. | `src/app/api/couriers/[courierId]/products/route.ts` |
| `/api/couriers/[courierId]/sync` | `POST` | Admin | Triggers live status/tariff sync with the carrier API. | `src/app/api/couriers/[courierId]/sync/route.ts` |
| `/api/couriers/webhook` | `POST` | Webhook Secret | Receives real-time carrier tracking webhooks and updates order/delivery status. | `src/app/api/couriers/webhook/route.ts` |
| `/api/cron/reconcile-couriers` | `GET`, `POST` | `CRON_SECRET` / Admin | Reconciles pending carrier validations and flushes Meta CAPI outbox. | `src/app/api/cron/reconcile-couriers/route.ts` |
| `/api/orders/stream` | `GET` | Admin | Server-Sent Events (SSE) stream pushing live new-order notifications to dashboard. | `src/app/api/orders/stream/route.ts` |
| `/api/orders/whatsapp` | `POST` | Admin / Staff | Generates WhatsApp confirmation message link or sends via Cloud API. | `src/app/api/orders/whatsapp/route.ts` |
| `/api/abandoned-orders` | `POST` | Public | Saves/updates in-progress checkout drafts for abandoned cart recovery. | `src/app/api/abandoned-orders/route.ts` |
| `/api/admin/abandoned-orders` | `GET`, `PATCH` | Admin | Lists abandoned orders and updates recovery status. | `src/app/api/admin/abandoned-orders/route.ts` |
| `/api/checkout/upsell` | `GET`, `POST` | Signed HMAC Token | Fetches eligible post-purchase upsell offer and appends accepted upsell to order. | `src/app/api/checkout/upsell/route.ts` |
| `/api/product-requests` | `GET`, `POST`, `PATCH`, `DELETE` | Public (`POST`) / Admin (`GET`/`PATCH`/`DELETE`) | Customer product request submission and admin inbox management. | `src/app/api/product-requests/route.ts` |
| `/api/reconciliation` | `GET`, `POST` | Admin | Uploads/parses courier Excel sheets and reconciles against store orders. | `src/app/api/reconciliation/route.ts` |
| `/api/reconciliation/actions` | `POST` | Admin | Applies reconciliation resolutions (mark delivered, return, adjust COD). | `src/app/api/reconciliation/actions/route.ts` |
| `/api/reconciliation/ai-summary` | `POST` | Admin | Generates Gemini AI accounting summary for a reconciliation batch. | `src/app/api/reconciliation/ai-summary/route.ts` |
| `/api/confirm-desk/orders` | `GET`, `POST` | Staff (`orva_staff_session`) | Fetches assigned/pending orders and records confirmation actions/phone reveals. | `src/app/api/confirm-desk/orders/route.ts` |
| `/api/confirm-desk/reconciliation` | `GET`, `POST` | Staff | Staff-scoped reconciliation batch inspection & upload. | `src/app/api/confirm-desk/reconciliation/route.ts` |
| `/api/confirm-desk/reconciliation/actions` | `POST` | Staff | Staff-scoped reconciliation actions. | `src/app/api/confirm-desk/reconciliation/actions/route.ts` |
| `/api/confirm-desk/reconciliation/ai-summary` | `POST` | Staff | Staff-scoped AI reconciliation summary. | `src/app/api/confirm-desk/reconciliation/ai-summary/route.ts` |
| `/api/team/confirmation` | `GET`, `POST` | Public (`staff login`) / Admin / Staff | Staff login/logout, member CRUD (admin), and admin-staff chat messages. | `src/app/api/team/confirmation/route.ts` |
| `/api/team/confirmation/orders-mention` | `GET` | Admin / Staff | Order autocomplete lookup for `@order` mentions in team chat. | `src/app/api/team/confirmation/orders-mention/route.ts` |
| `/api/risk` | `POST` | Admin | Updates customer risk profile (`TRUSTED_BUYER`, `WATCHLIST`, `BLOCKED`). | `src/app/api/risk/route.ts` |
| `/api/risk/spams` & `/api/risk/spams/count` | `GET` | Admin | Lists quarantined spam orders and badge count. | `src/app/api/risk/spams/route.ts`, `count/route.ts` |
| `/api/risk/orders/[orderId]` | `PATCH` | Admin | Rescues a quarantined order or confirms it as spam. | `src/app/api/risk/orders/[orderId]/route.ts` |
| `/api/risk/orders/[orderId]/ai-verdict` | `POST` | Admin | Requests Gemini AI behavioral spam verdict for an order. | `src/app/api/risk/orders/[orderId]/ai-verdict/route.ts` |
| `/api/risk/exclusion-export` | `GET` | Admin | Exports blocked/spam customer phones/hashes for ad-network exclusion lists. | `src/app/api/risk/exclusion-export/route.ts` |
| `/api/integrations/meta-ads` | `GET`, `POST` | Admin | Syncs Meta Ads spend/campaigns and links campaigns to products for profitability. | `src/app/api/integrations/meta-ads/route.ts` |
| `/api/integrations/meta-capi` | `GET`, `POST` | Admin | Inspects `meta_conversion_events` outbox, triggers retry/flush, or sends diagnostic test event. | `src/app/api/integrations/meta-capi/route.ts` |
| `/api/integrations/tiktok/*` | `GET`, `POST`, `DELETE` | Admin / OAuth / Webhook | Full TikTok integration: `accounts`, `connect`, `callback`, `forms`, `sync`, `webhook`, `domain-verify`. | `src/app/api/integrations/tiktok/*/route.ts` |
| `/api/analytics/conversion-summary` | `GET` | Admin | Aggregates conversion rates by storefront theme template and date window. | `src/app/api/analytics/conversion-summary/route.ts` |
| `/api/reports/order-money` | `GET` | Admin | Financial summary report of expected vs. collected COD money. | `src/app/api/reports/order-money/route.ts` |
| `/api/telegram/pending-reminders` | `GET`, `POST` | `CRON_SECRET` / Admin | Evaluates stale pending orders and sends Telegram reminder alerts. | `src/app/api/telegram/pending-reminders/route.ts` |
| `/api/ai-agent` & `/api/ai-agent/files` | `GET`, `POST`, `DELETE` | Admin | Floating AI assistant chat and uploaded accounting file management. | `src/app/api/ai-agent/route.ts`, `files/route.ts` |
| `/api/media`, `/api/media/settings`, `/api/media/migrate-legacy`, `/api/uploads` | `GET`, `POST`, `PATCH`, `DELETE` | Admin | Media asset listing, chunked uploads, storage settings, and legacy media migration. | `src/app/api/media/*/route.ts`, `src/app/api/uploads/route.ts` |
| `/api/mailbox` | `GET` | Admin | Reads store inbox via IMAP (`imapflow` + `mailparser`). | `src/app/api/mailbox/route.ts` |
| `/api/catalog/feed.xml` | `GET` | Public | Dynamic Meta/Google product catalog XML feed. | `src/app/api/catalog/feed.xml/route.ts` |
| `/api/mcp` | `GET`, `POST` | Public (Read-only catalog) | Storefront Model Context Protocol (MCP) endpoint for AI shopping agents. | `src/app/api/mcp/route.ts` |

---

## 7. Data Flow

A typical customer order submission travels from the storefront UI through Server Action validation, authoritative pricing & risk scoring, Supabase persistence, async side effects (Telegram + Meta CAPI outbox), and live dashboard SSE updates back to the UI:

```mermaid
flowchart LR
    UI["Storefront UI<br/>EmbeddedCodOrderForm"] -->|"Server Action<br/>submitCodOrderAction()"| SA["Validation & Pricing<br/>Zod + delivery_fees + Risk Score"]
    SA -->|"Insert order, items,<br/>customer, risk_profile"| DB[("Supabase PostgreSQL")]
    SA -->|"Enqueue Lead event"| CAPI["meta_conversion_events<br/>Outbox -> Meta Graph API"]
    SA -->|"Send HTML alert"| TG["Telegram Bot API<br/>@speardzl3abed_bot"]
    SA -->|"Return orderNumber<br/>& upsellToken"| CONF["/checkout/confirmation"]
    DB -->|"SSE /api/orders/stream<br/>& /api/delivery"| ADMIN["Admin Dashboard &<br/>Confirm Desk UI"]
```

---

## 8. Components

### Layout Components (`src/components/storefront/layout/`, `src/app/(main)/dashboard/_components/`)
- `StorefrontHeader` (`storefront-header.tsx`): Renders storefront navbar (`spear_cupertino` minimal `SPEAR.DZ Store` + 58-wilaya pill, or `ecodrip` / `ecodrip_simple` headers); props: `products`, `logoUrl`, `brandName`, `language`, `themeTemplate`, `showSearch`.
- `StorefrontFooter` (`storefront-footer.tsx`): Renders theme-aware footer (`spear_cupertino` minimal bar or full dark footer); props: `products`, `logoUrl`, `brandName`, `themeTemplate`.
- `AppSidebar` (`dashboard/_components/sidebar/app-sidebar.tsx`): Collapsible RTL/LTR admin navigation sidebar; props: `variant`, `collapsible`.
- `AdminSessionGate` (`dashboard/_components/admin-session-gate.tsx`): Client auth boundary and password gate wrapping `/dashboard/*`; props: `children`.
- `ConfirmDeskShell` (`confirm-desk/_components/confirm-desk-shell.tsx`): Staff workspace shell and session boundary for `/confirm-desk/*`; props: `children`.

### Form Components
- `EmbeddedCodOrderForm` (`src/components/storefront/checkout/embedded-cod-order-form.tsx`): Full Algerian COD checkout form (wilaya/commune cascading selects, domicile vs. stop-desk toggle, phone validation, abandoned draft capture, `submitCodOrderAction`); props: `pack`, `selectedVariant`, `formConfig`, `shippingPolicy`, etc.
- `LoginForm` (`src/app/(main)/auth/_components/login-form.tsx`): Zod-validated email/password template login form; props: `showRememberMe`, `wrapSubmitButton`.
- `RegisterForm` (`src/app/(main)/auth/_components/register-form.tsx`): Zod-validated template registration form.
- `TeamLoginForm` (`src/app/confirm-desk/_components/team-login-form.tsx`): Staff username/password login form wired to `/api/team/confirmation/`.
- `ProductRequestForm` (`src/components/storefront/home/product-request-form.tsx`): Public customer product request form wired to `POST /api/product-requests`.

### Product & Storefront Components (`src/components/storefront/pack/`, `catalog/`, `shop/`)
- `SpearCupertinoProductView` (`pack/spear-cupertino-product-view.tsx`): Default Cupertino Pure White product & home showcase with 4:5/1:1 hero, thumbnails, variant picker, embedded COD form, box contents, and floating glass mobile CTA; props: `pack`, `otherOffers`, `customFields`, `shippingPolicy`, `variantOffers`, `codFormConfig`.
- `DynamicPackLayout` (`pack/dynamic-pack-layout.tsx`): Routes product rendering between `spear_cupertino`, `ecodrip`, and `ecodrip_simple` templates; props: `product`, `settings`, `otherProducts`.
- `ProductCard` (`catalog/product-card.tsx`): Storefront catalog card styled per active theme template; props: `product`, `themeTemplate`, `spreeTheme`.
- `ShopCatalogClient` (`shop/shop-catalog-client.tsx`): Client-side category filter and search grid for `/shop`; props: `products`, `categories`, `initialQuery`, `themeTemplate`, `spreeTheme`.
- `VariantOfferPicker` (`pack/variant-offer-picker.tsx`) & `CustomSpecsSection` (`pack/custom-specs-section.tsx`): Variant/bundle offer selector and 2-column product specification table.

### Admin & Domain Components
- `SettingsIntegrations` (`dashboard/settings/settings-integrations.tsx`): Master settings & gateways UI (Store theme selector, Telegram Bot + Test Alert + Save-after-Test, Meta Pixel/CAPI live preview + Save-after-Test, TikTok, Couriers, Gemini AI).
- `ThemeFormCustomizerCard` (`dashboard/settings/_components/theme-form-customizer-card.tsx`): 3-template storefront switcher (`SPEAR DZ الأصلي`, `ecodrip simple`, `ecodrip`) and COD form contrast/layout customizer.
- `OrderPushDialog` & `OrderDetailsDrawer` (`dashboard/ecommerce/_components/`): Order detail inspection, item editing, and live carrier waybill creation.
- `AlgeriaMap` (`dashboard/logistics/_components/algeria-map.tsx`): Interactive D3/TopoJSON GeoAlgeria choropleth map of orders/demand across 69 wilayas.
- `FloatingAIChat` (`dashboard/_components/floating-ai-chat.tsx`): Gemini-powered operations & accounting assistant floating drawer.

### UI Primitives & Animation Libraries
- `src/components/ui/` (65 files): `shadcn` (`base-nova` / `@base-ui/react`) primitives (`Button`, `Input`, `Field`, `Card`, `Dialog`, `Drawer`, `Table`, `Tabs`, `Select`, `Badge`, `Sidebar`, `Toast`, `Tooltip`, etc.).
- `src/components/reui/` (28 files): Extended `@reui` data-grid, stat cards, and dashboard primitives.
- `src/components/affectui/` (7 files): Motion/accent UI primitives.
- `src/components/reactbits/` (3 files): `LightRays`, `BlurText`, and `Magnet` (used on `/auth/v2/login`).

---

## 9. State Management and Data Fetching

- **Global Client State:**
  - `src/stores/preferences/preferences-store.ts` (`zustand/vanilla` + `PreferencesStoreProvider`): Manages `theme_mode`, `theme_preset`, `content_layout`, `navbar_style`, `sidebar_variant`, `sidebar_collapsible`, and `font`, syncing changes to DOM `data-*` attributes and persisting via cookies (`persistPreference`).
  - `src/lib/page-builder/store.ts` & `use-page-builder-store.ts` (`zustand`): Manages canvas blocks, selection, undo/redo history, and inspector state in the Product Page Designer.
  - React Context providers: `AdminLocaleProvider` (AR/FR/EN dashboard direction & strings), `AdminSessionContext` (logout), `ConfirmDeskSession` (staff member state), `EcommerceOverviewContext` (shared overview filters/data).
- **Server Data Fetching & Caching:**
  - Public storefront pages (`src/app/(storefront)/*`) use `export const dynamic = "force-dynamic"` and fetch from Supabase via `listPublishedProducts()`, `publicListActiveCategories()`, and `getCachedPublicSettingsSnapshot()` (`react.cache` + `next/cache` `unstable_cache` invalidated via `revalidateTag`/`revalidatePath` on settings save).
  - Admin and Confirm Desk pages fetch via `orvaFetch` / `fetch` against `/api/*` endpoints and subscribe to `/api/orders/stream` (SSE) for real-time order notifications.
- **Form Validation:**
  - Client forms use `react-hook-form` + `@hookform/resolvers/zod` + `zod` schemas (e.g., `LoginForm`, `RegisterForm`, `EmbeddedCodOrderForm`).
  - Server Actions and API routes re-validate payloads, phone numbers (Algerian regex), wilaya/commune codes, and recalculate authoritative prices/shipping fees server-side.

---

## 10. Environment Variables

All `process.env.*` variables referenced across `src/` (names only; no values):

| Category | Variable Name | Purpose | Required? |
| --- | --- | --- | --- |
| **Database (Supabase)** | `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | **Required** (either) |
| | `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY` | Server-side privileged Supabase key | **Required** (either) |
| **App & Runtime** | `NODE_ENV` | Runtime mode (`development` / `production` / `test`) | Standard |
| | `NEXT_PUBLIC_APP_URL`, `APP_URL` | Canonical base URL for metadata, links, and Telegram order URLs | Recommended |
| | `STORE_ID`, `NEXT_PUBLIC_STORE_ID` | Store identifier (defaults to `spear_dz`) | Optional |
| **Auth & Security** | `ADMIN_PASSWORD`, `ORVA_ADMIN_PASSWORD` | Admin dashboard password | **Required in prod** |
| | `ADMIN_JWT_SECRET`, `ADMIN_SESSION_SECRET` | HMAC secret (>= 16 chars) for `orva_admin_session` | **Required in prod** |
| | `STAFF_JWT_SECRET` | HMAC secret for `orva_staff_session` (falls back to admin secret) | Recommended |
| | `COURIER_ENCRYPTION_KEY` | AES-256-GCM key for encrypting courier credentials in DB | Recommended |
| | `META_TOKEN_ENCRYPTION_KEY` | 64-char hex AES-256-GCM key for Meta CAPI token encryption | **Required in prod** (for Meta CAPI) |
| | `TIKTOK_TOKEN_ENCRYPTION_KEY` | 64-char hex AES-256-GCM key for TikTok token encryption | Optional |
| | `UPSELL_HMAC_SECRET` | Secret signing post-purchase upsell tokens | Recommended |
| | `CRON_SECRET` | Bearer secret authorizing cron routes (`/api/cron/*`, `/api/telegram/pending-reminders`) | Recommended |
| | `DEV_BYPASS_ADMIN_AUTH`, `NEXT_PUBLIC_ALLOW_DEMO_MODE`, `ORVA_DEMO_MODE` | Local development/demo flags (disabled in production) | Optional |
| **Telegram** | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | SPEAR DZ BotFather token and target channel/chat ID | Optional (or DB) |
| | `TELEGRAM_PENDING_EPOCH_ISO`, `TIKTOK_TELEGRAM_ALERTS_ENABLED` | Pending reminder cutoff & TikTok lead Telegram alert toggle | Optional |
| **Meta Pixel & Ads** | `META_PIXEL_ID`, `NEXT_PUBLIC_META_PIXEL_ID` | Meta Pixel ID | Optional (or DB) |
| | `META_CAPI_TOKEN`, `META_CAPI_API_VERSION`, `META_TEST_EVENT_CODE`, `META_USD_TO_DZD_RATE` | Meta Conversions API token, Graph version, test code, and DZD/USD rate | Optional (or DB) |
| | `META_ACCESS_TOKEN`, `META_ADS_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`, `FB_AD_ACCOUNT_ID` | Meta Marketing API credentials for campaign profitability | Optional |
| **TikTok** | `TIKTOK_PIXEL_ID`, `NEXT_PUBLIC_TIKTOK_PIXEL_ID`, `TIKTOK_EVENTS_API_TOKEN`, `TIKTOK_TEST_EVENT_CODE` | TikTok Pixel & Events API | Optional |
| | `TIKTOK_APP_ID`, `TIKTOK_APP_SECRET`, `TIKTOK_ADVERTISER_ID`, `TIKTOK_API_VERSION`, `TIKTOK_ENV`, `TIKTOK_REDIRECT_URI`, `TIKTOK_SANDBOX_MODE`, `TIKTOK_STRICT_NUMERIC_APP_ID` | TikTok OAuth & Lead Gen API configuration | Optional |
| | `TIKTOK_WEBHOOK_SECRET`, `TIKTOK_REQUIRE_DEDICATED_WEBHOOK_SECRET`, `TIKTOK_SYNC_CRON_SECRET`, `TIKTOK_TRUSTED_IP_HEADER`, `TIKTOK_WEBHOOK_MAX_AGE_SECONDS`, `TIKTOK_WEBHOOK_RATE_LIMIT_MAX`, `TIKTOK_WEBHOOK_GLOBAL_RATE_LIMIT_MAX` | TikTok webhook verification & rate-limiting | Optional |
| **Couriers** | `REDEX_API_TOKEN`, `REDEX_BASE_URL`, `REDEX_WEBHOOK_SECRET` | EcoTrack / ReDex credentials & webhook secret | Optional (or DB) |
| | `ECOTRACK_API_TOKEN`, `ECOTRACK_BASE_URL` | Generic EcoTrack credentials | Optional (or DB) |
| | `YALIDINE_API_ID`, `YALIDINE_API_TOKEN` | Yalidine Express credentials | Optional (or DB) |
| | `ZR_EXPRESS_API_KEY`, `ZR_EXPRESS_API_SECRET` | ZR Express (Procolis) credentials | Optional (or DB) |
| | `MAYSTRO_API_TOKEN`, `NOEST_API_TOKEN`, `NOEST_USER_GUID`, `COURIER_WEBHOOK_SECRET` | Maystro, Noest, and shared courier webhook secret | Optional (or DB) |
| **AI (Gemini & Image Studio)** | `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_IMAGE_MODEL`, `GEMINI_AGENT_NAME`, `GEMINI_PROJECT_NAME`, `GEMINI_PROJECT_NUMBER` | Google Gemini AI chat, copywriting, reconciliation, and image studio | Optional (or DB) |
| | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Cloudflare Workers AI image provider option | Optional |
| **Media & Email** | `MEDIA_STORAGE_PROVIDER`, `MEDIA_PUBLIC_BASE_URL`, `MEDIA_UPLOAD_ENDPOINT`, `MEDIA_UPLOAD_SECRET` | Media storage override settings | Optional |
| | `HOSTINGER_IMAP_HOST`, `HOSTINGER_IMAP_PORT`, `HOSTINGER_IMAP_USER`, `HOSTINGER_IMAP_PASSWORD` | IMAP credentials for `/api/mailbox` | Optional |
| **Vercel Analytics** | `VERCEL_ACCESS_TOKEN`, `VERCEL_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_PROJECT_NAME`, `VERCEL_TEAM_ID`, `VERCEL_TEAM_SLUG` | Vercel API credentials for analytics checks | Optional |
| **Testing / Local Fallback** | `ORVA_DISABLE_IN_MEMORY_DEDUP`, `ORVA_FALLBACK_ORDERS_PATH` | Test-only dedup toggle and local JSON fallback orders path | Optional |

---

## 11. Styling and Design System

- **Tailwind CSS v4 & Global Styles:** Configured in `src/app/globals.css` (`@import "tailwindcss"`, `@import "tw-animate-css"`, `@import "shadcn/tailwind.css"`) and `postcss.config.mjs`. `components.json` specifies `style: "base-nova"`, `baseColor: "neutral"`, `cssVariables: true`, `iconLibrary: "lucide"`, `rtl: true`.
- **Theme Presets (`src/styles/presets/`):** `brutalist.css`, `soft-pop.css`, and `tangerine.css` (activated via `data-theme-preset` on `<html>`), plus the default neutral monochrome theme in `src/app/globals.css`.
- **Actual Color Tokens (`src/app/globals.css`):**
  - **Light (`:root`):** `--background: oklch(1 0 0)`, `--foreground: oklch(0.145 0 0)`, `--card: oklch(1 0 0)`, `--primary: oklch(0.205 0 0)`, `--primary-foreground: oklch(0.985 0 0)`, `--secondary`/`--muted`/`--accent: oklch(0.97 0 0)`, `--muted-foreground: oklch(0.556 0 0)`, `--border`/`--input: oklch(0.922 0 0)`, `--ring: oklch(0.708 0 0)`, `--destructive: oklch(0.577 0.245 27.325)`.
  - **Dark (`.dark`):** `--background: oklch(0.145 0 0)`, `--foreground: oklch(0.985 0 0)`, `--card: oklch(0.205 0 0)`, `--primary: oklch(0.922 0 0)`, `--primary-foreground: oklch(0.205 0 0)`, `--secondary`/`--muted`/`--accent: oklch(0.269 0 0)`, `--muted-foreground: oklch(0.708 0 0)`, `--border: oklch(1 0 0 / 10%)`, `--input: oklch(1 0 0 / 15%)`, `--ring: oklch(0.556 0 0)`, `--destructive: oklch(0.704 0.191 22.216)`.
  - **Cupertino Storefront (`spear_cupertino`):** Pure white `#ffffff` canvas, `#f4f3f8` soft surface cards, `#eeedf3`/`#e3e2e7` hairline borders, `#1a1b1f` primary text, `#515f74` secondary text, `#000000` solid black pill CTAs.
- **Fonts (`src/lib/fonts/registry.ts`):**
  - `Thmanyah Sans` (`--font-thmanyah`, local `.woff2` weights 300/400/500/700/900 — universal default)
  - `Thmanyah Serif Text` (`--font-thmanyah-serif`, local `.woff2`)
  - `Thmanyah Serif Display` (`--font-thmanyah-display`, local `.woff2`)
  - `Tajawal` (`--font-tajawal`, local `.ttf` weights 200–900)
  - `Geist` (`--font-geist`, Google Font Latin)

---

## 12. Setup and Scripts

From `package.json`:

| Command | Script | What It Does |
| --- | --- | --- |
| `npm install` | *(standard)* | Installs dependencies and runs `prepare` (`husky`). |
| `npm run dev` | `next dev` | Starts Next.js development server (uses `.next-dev` dist dir). |
| `npm run build` | `next build` | Builds standalone production bundle into `.next`. |
| `npm run start` | `next start` | Runs the compiled production server. |
| `npm run lint` | `biome lint` | Runs Biome linter. |
| `npm run format` | `biome format --write` | Formats code with Biome. |
| `npm run check` | `biome check` | Runs Biome lint + format checks. |
| `npm run check:fix` | `biome check --write` | Auto-fixes Biome lint and formatting issues. |
| `npm run generate:presets` | `ts-node -P tsconfig.scripts.json src/scripts/generate-theme-presets.ts` | Regenerates CSS theme presets. |
| `npm run test:migrations` | `node scripts/validate-migrations-pg.mjs` | Validates SQL migrations against PGlite/Postgres. |
| `npm run test:e2e` | `npx tsx tests/e2e/runner.ts` | Runs the TypeScript E2E test runner. |
| `npm run test:phase7e` .. `test:phase8a1` | `ts-node ... ../../scripts/audit-*.js` | Legacy external audit script hooks (reference `../../scripts/` outside this repo). |

---

## 13. Current Status

### Features Appearing Complete
- **Storefront (`spear_cupertino`, `ecodrip`, `ecodrip_simple`):** Home, `/shop`, `/pack1..3`, `/p/[slug]`, embedded COD checkout, 69-wilaya delivery fee calculation, abandoned draft capture, post-purchase upsells, and legal pages.
- **Admin Dashboard (`/dashboard/*`):** Session gate (`orva_admin_session`), orders OMS, multi-courier adapters (EcoTrack/Redex, Yalidine, ZR Express, Maystro, Noest), Excel/courier reconciliation with AI summary, anti-spam risk scoring, product/category/media management, visual page builder, Meta Pixel & durable CAPI outbox, Meta Ads profitability, Telegram Bot (`@speardzl3abed_bot`) + Test Alert, and GeoAlgeria demand map.
- **Confirmation Desk (`/confirm-desk/*`):** Staff auth (`orva_staff_session`), order confirmation queue, phone reveals, outcomes, and admin-staff chat.

### Features Appearing Partial, Legacy, or Unwired
- **Template Auth Pages (`/auth/v1/*`, `/auth/v2/*`):** `src/app/(main)/auth/_components/login-form.tsx` and `register-form.tsx` only show a client-side toast on submit and are **not** connected to `/api/auth` or any user registration backend.
- **Legacy `ORVA` / `Studio Admin` References Remaining:**
  - `src/config/app-config.ts` still defines `APP_CONFIG.name = "Studio Admin"`.
  - `next.config.mjs` still lists `orva-store.com` / `media.orva-store.com` in `images.remotePatterns` and `redirects` (instead of `spear-dz.com` / Supabase Storage hostname).
  - `src/app/confirm-desk/_data/seo.ts` and `team-login-form.tsx` still display `ORVA Team`.
  - `src/app/layout.tsx` still mounts `@vercel/analytics/next` (`<Analytics />`).
- **Build & TypeScript Config:** `next.config.mjs` has `typescript: { ignoreBuildErrors: true }` (though `npx tsc --noEmit` currently passes cleanly).
- **Broken Legacy Test Scripts:** `package.json` scripts `test:phase7e` through `test:phase8a1` point to `../../scripts/audit-*.js`, which do not exist inside this workspace.
- **Unused Legacy Dependency:** `mysql2` `^3.26.0` remains in `package.json` even though the database layer was migrated to Supabase (`src/lib/db/supabase.ts`).

### TODO / FIXME Comments
- **None found:** A full scan of `src/` for `TODO`, `FIXME`, `HACK`, and `XXX` returned **0 matches**.

---

## 14. Unknowns

- **Live Supabase Migration State:** It cannot be confirmed from local files alone whether `supabase/migrations/20261217_speardz_orvastore_full_bridge.sql` and `node scripts/migrate-speardz-data.mjs` have already been executed against the live Supabase project (`whicjuopxnwhoxqgkrnf`).
- **Production Deployment Target & Domain DNS:** While `.vercel/` and `output: "standalone"` exist, the active production hosting platform, custom domain DNS (`spear-dz.com`), and configured production environment variables/secrets cannot be verified from source code alone.
- **Intended Future Role of `/auth/v2/login` & `/auth/v2/register`:** It is unclear from the code whether `/auth/v2/login` is intended to replace `AdminSessionGate`'s inline password prompt, serve customer accounts, or remain a standalone auth UI.
- **External Account States:** Active status of external third-party accounts (Meta Business/Ad Account, TikTok Business OAuth app, Hostinger IMAP mailbox, Yalidine/ZR Express/Redex live merchant tokens, and Vercel Analytics API tokens) cannot be confirmed without live credential/account inspection.
