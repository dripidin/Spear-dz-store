# Track 1 Design Spec — Order Strength (4-Bar Meter), Lifecycle Risk Learning & Admin AI Filtering

**Date:** 2026-12-23
**Branch:** `feat/order-strength-4bars-and-ai` (Preview first; push to `main` only after `approve main`)
**Scope:** Track 1 of Store Owner Dashboard Upgrade (Track 2 will follow separately).

---

## 1. Intent & Why
The store owner reported three connected blind spots in the live dashboard:
1. **Returned orders showing `risk_score = 0` (`✓ 0`):** On TARGET `tpngekdhrgfbgtsemtzu`, 64 of 67 returned orders still carry `risk_score = 0`, `risk_events` has 0 rows, and `CANCELLED` transitions were not updating customer reputation or logging events.
2. **Opaque numeric risk badge (`✓ 0` / `⚠ 45/100`):** A number does not tell confirmation staff or the owner at a glance whether an order is strong, new/neutral, cautious, or dangerous.
3. **Admin AI Agent cannot filter by order strength:** `store-ai-context.ts` omits `riskScore`, `riskLevel`, and customer delivery/return history from `NormalizedAiOrder` and `StoreReportSnapshot`.

## 2. Constraints
- **Zero DB schema changes:** Reuse existing `orders`, `customer_risk_profiles`, and `risk_events` columns cleanly.
- **No unapproved DB writes:** No live database mutations or backfill writes during code/Preview verification; runtime enrichment fixes historical returned orders immediately in the UI and AI context without touching production rows, while new `RETURNED` / `CANCELLED` / `DELIVERED` transitions record `risk_events` and `orders.risk_score` going forward.
- **UI primitives:** Use `src/components/ui/tooltip` + semantic theme tokens (pill-free 4 rising thick bars `1..4`, matching `ReUI` weight and clean RTL alignment).
- **Preserve Meta CAPI / Risk invariants:** Keep phone-typing anti-spam tolerance, `DELIVERED -> is_spam = false`, and Meta Pixel/CAPI isolation intact.

## 3. Selected Approach (Approach A)
1. **Pure Strength Engine (`src/lib/risk/order-strength.ts`):**
   - Computes `bars: 1 | 2 | 3 | 4` (`1`: خطر/مرتجع متكرر [rose], `2`: حذرة/مرتجع سابق أو ولاية ضعيفة [amber], `3`: طلبية جديدة سليمة [sky], `4`: موثوق/تسليم سابق مؤكد [emerald]) by combining stored `riskScore`, order status (`returned`/`cancelled`/`delivered`), `wilayaWarning`, and `customer_risk_profiles` counts.
   - Prevents returned orders from appearing healthy even when historical `orders.risk_score === 0`.
2. **Lifecycle Learning & `risk_events` (`order-risk-engine.ts` + `order-lifecycle-signals.ts`):**
   - Expand `loadHistorySignals` phone query to match normalized & `+213` variants on both `customer_phone` and `phone`.
   - Write non-blocking `risk_events` records on `DELIVERED`, `RETURNED`, `CANCELLED`, and `SPAM_QUARANTINED`.
   - On `RETURNED` / `CANCELLED`, update `customer_risk_profiles` AND bump `orders.risk_score` / `orders.risk_level` / `orders.risk_reasons` cleanly so future lookups and exports see real risk.
3. **4-Bar Meter Component & Dashboard Filters (`OrderStrengthBars` + `columns.tsx` + `recent-orders.tsx`):**
   - Replace `✓ 0` / `⚠ score/100` in Orders table with `<OrderStrengthBars />` + interactive tooltip showing score, customer history (`delivered`/`returned`), and reasons; clicking opens the Risk Override/Details modal.
   - Add strength filter chips/options (`قوية (4/4)` / `جيدة (3/4)` / `ضعيفة وحذرة (1-2/4)`).
4. **Admin AI Agent Order Strength Filtering (`store-ai-context.ts`):**
   - Batch-load `customer_risk_profiles` in `loadLiveOrdersForAi()`, attach `strengthBars`, `strengthLabelAr`, `riskScore`, `customerDeliveredCount`, and `customerReturnedCount` to every `NormalizedAiOrder`.
   - Add `orderStrengthBreakdown`, `weakOrdersSample`, and `strongOrdersSample` to `StoreReportSnapshot`, extend `searchOrdersByQuery()` for strength queries (`ضعيفة` / `قوية` / `4 بار` / `1 بار` / `مرتجع`), and instruct Gemini in the system prompt.
