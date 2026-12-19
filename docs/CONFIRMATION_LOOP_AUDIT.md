# Confirmation Loop Audit (Phase 1)

> Strictly read-only investigation of `Spear-DZ-v2`. No source code was modified in Phase 1.

---

## 1. Telegram Pending Reminders: Exact Queries & Filter Conditions

### Execution Path
1. `src/app/api/telegram/pending-reminders/route.ts` (lines 40–66): Authenticates cron secret, admin session, or active staff session, then calls `runPendingTelegramReminder()`.
2. `src/lib/telegram/pending-reminder-runner.ts` (lines 204–274): Serializes execution, checks schedule gate (`REMINDER_DAILY_CAP = 2` per `Africa/Algiers` day, `REMINDER_GAP_MS = 6h`), acquires a 90s lock on `site_settings.integrations.telegram_pending_reminders`, loads candidates via `loadCandidates()` (lines 162–176), filters them via `selectReminderOrders(candidates, activeEpoch)` (line 227), and sends HTML via `sendTelegram()`.

### Query 1 — Operational Orders (`"pending"` input)
- **File:** `src/lib/reports/load-order-money.ts` (lines 107–111, mapped at lines 68–91)
- **Query:**
  ```ts
  db.from("orders").select(ORDER_COLUMNS).order("created_at", { ascending: false })
  ```
- **Order ID Resolution (line 69):**
  ```ts
  const orderId = readText(raw, "order_id", "orderId", "order_number", "orderNumber", "id");
  ```
- **`"قيد الانتظار"` (`pending`) Filter Condition — `src/lib/telegram/pending-reminder.ts` (lines 98–132):**
  ```ts
  function isStillPending(order: PendingReminderCandidate): boolean {
    if (order.isSpam || order.conversionArchived) return false;
    if (order.confirmationOutcome === "confirmed" || order.confirmationOutcome === "rejected") return false;
    const bucket = resolveOperationalOrderBucket({
      status: order.status,
      carrier_status: order.carrierStatus,
      in_redex: false,
      redex_tracking_code: null,
      redex_tracking_id: null,
    });
    return bucket === "Pending";
  }
  ```
  Plus the epoch check in `selectReminderOrders()` (lines 119–121):
  ```ts
  const since = pendingSinceMs(order.pendingSince); // mapped from order.createdAt
  if (since === null || since < epochMs) continue;
  if (!isStillPending(order)) continue;
  ```
  Where `resolveOperationalOrderBucket()` (`src/app/(main)/dashboard/ecommerce/_components/recent-orders-table/schema.ts`, lines 80–116) returns `"Pending"` whenever `status` is not `cancelled`/`canceled`/`deleted`/`delivered`/`returned`/`shipped`/`in_transit`/`out_for_delivery`/`redex_station`/`pushed`/`confirmed` and `carrier_status` is not in the carrier status sets.

### Query 2 — Confirmation Outcomes (`"no outcome"` / `"بلا حالة واضحة"`)
- **File:** `src/lib/telegram/pending-reminder-runner.ts` (lines 139–160, joined at line 174)
- **Query:**
  ```ts
  const { data, error } = await db.from("confirmation_outcomes").select("order_id, outcome");
  ```
- **Normalization (lines 139–142):**
  ```ts
  function normalizeOutcome(value: string): ConfirmationOutcome | null {
    if (value === "confirmed" || value === "rejected" || value === "no_answer") return value;
    return null;
  }
  ```
- **Join (line 174):**
  ```ts
  confirmationOutcome: outcomes.get(order.orderId) ?? null,
  ```
- **`"بلا حالة واضحة"` (`oldUnclear`) Filter Condition — `src/lib/telegram/pending-reminder.ts` (line 129):**
  ```ts
  if (order.confirmationOutcome === null) oldUnclear.push(link);
  ```

---

## 2. All Writers to `confirmation_outcomes` and `orders.status`

| Writer / Endpoint | File & Lines | Writes `confirmation_outcomes`? | Writes `orders.status`? | Notes on Confirm / Reject / Postpone |
| --- | --- | --- | --- | --- |
| `POST /api/confirm-desk/orders` (`action: "outcome"`) | `src/app/api/confirm-desk/orders/route.ts:183–196` -> `src/lib/team/confirmation-team.ts:907–996, 1029–1105` | **Yes** (`upsert` on `order_id`: `outcome` in `confirmed \| rejected \| no_answer`, `member_id`, `recorded_at`) | **Partial** (`confirmed` -> `"CONFIRMED"`, `rejected` -> `"CANCELLED"`, `no_answer` -> **no change**, stays `"pending"`) | Separate sequential queries (not atomic). Rejects edits if `trackingCode` exists. No `"postponed"` enum value. |
| `POST /api/confirm-desk/orders` (`action: "cancel"`) | `src/app/api/confirm-desk/orders/route.ts:198–212` | **Yes** (calls `recordConfirmationOutcome` with `outcome: "rejected"`) | **Yes** (`"CANCELLED"` via `syncOrderStatusFromOutcome`) | Appends cancellation reason to `orders.remarks`. |
| `POST /api/team/confirmation` (`action: "outcome"`) | `src/app/api/team/confirmation/route.ts:311–324` | **Yes** (calls `recordConfirmationOutcome`) | **Partial** (same as above) | Supports admin (if `memberId` passed) or staff. |
| `POST /api/confirm-desk/orders` (`action: "update_status"` / `"bulk_update_status"`) | `src/app/api/confirm-desk/orders/route.ts:290–299` -> `src/lib/team/confirmation-team.ts:2368–2455` | **NO** | **Yes** (`PENDING \| CONFIRMED \| CANCELLED`) | Bypasses `confirmation_outcomes` completely. |
| `POST /api/confirm-desk/orders` (`action: "push_courier"`) | `src/app/api/confirm-desk/orders/route.ts:214–226` -> `src/lib/team/confirmation-team.ts:2752–2810` | **NO** (reads `confirmation_outcomes` only) | **Yes** (`"SHIPPED"` + `tracking_code`) | Does not backfill a `confirmed` outcome row if pushed directly. |
| `POST /api/delivery` (`action: "update_status"` / `"bulk_update_status"`) | `src/app/api/delivery/route.ts:356–448, 1371–1400, 1999–2036` | **NO** | **Yes** (`PENDING \| CONFIRMED \| CANCELLED \| DELIVERED \| RETURNED`) | Admin dashboard status changes never write to `confirmation_outcomes`. |
| `POST /api/delivery` (`action: "cancel_order"`) | `src/app/api/delivery/route.ts:450–605, 2039–2046` | **NO** | **Yes** (`"CANCELLED"`) | Admin cancellation never writes `"rejected"` to `confirmation_outcomes`. |
| `POST /api/delivery` (`action: "create"` / `"push_order"`) | `src/app/api/delivery/route.ts:3150–3630` | **NO** | **Yes** (`"PUSHED"`) | Admin courier dispatch never records a `"confirmed"` outcome. |

---

## 3. Comparison & Root Causes of Mismatch

### Does recording an outcome update `orders.status`, `confirmation_outcomes`, both, or neither?
- **Via `recordConfirmationOutcome()`** (`confirm-desk` `action: "outcome"` / `"cancel"`): updates **both** for `confirmed` (`CONFIRMED`) and `rejected` (`CANCELLED`), but updates **only `confirmation_outcomes`** (and appends a remark) for `no_answer` (leaving `orders.status = "pending"`).
- **Via `updateStaffOrderStatus()` or Admin `/api/delivery` (`update_status`, `bulk_update_status`, `cancel_order`, `push_order`)**: updates **`orders.status` ONLY** and **never writes `confirmation_outcomes`**.

### Root Causes Identified

1. **Split Write Paths (No Single Source of Truth):**
   - Admin order updates (`POST /api/delivery`) and staff status updates (`POST /api/confirm-desk/orders` `update_status` / `bulk_update_status`) bypass `recordConfirmationOutcome()` and never touch `confirmation_outcomes`.
   - Meanwhile, Admin users on `/dashboard/orders` have **no** outcome endpoint or UI action to record `postponed` / `no_answer` at all (calling `POST /api/team/confirmation` `action: "outcome"` even requires an explicit `memberId`, line 312).
2. **Exact-Key Join Mismatch in `pending-reminder-runner.ts` (Line 174):**
   - `recordConfirmationOutcome()` writes `order_id = existing?.order_id ?? (activeOrder.orderNumber || cleanOrder)` (`src/lib/team/confirmation-team.ts:944`).
   - `loadOperationalOrders()` derives `order.orderId` using `readText(raw, "order_id", "orderId", "order_number", "orderNumber", "id")` (`src/lib/reports/load-order-money.ts:69`).
   - `pending-reminder-runner.ts:174` looks up `outcomes.get(order.orderId) ?? null` using only a **single** key, whereas `listStaffOrderQueue()` (`confirmation-team.ts:1741`) checks **both** `o.id` and `o.orderNumber`. Whenever `confirmation_outcomes.order_id` stores `id` or `order_number` that differs from `orders.order_id`, the reminder runner fails to match it and flags the order as `"بلا حالة واضحة"`.
3. **Postpone / `no_answer` Handling Gap:**
   - There is no `"postponed"` outcome in `outcomeSchema` (`confirm-desk/orders/route.ts:68`), `recordConfirmationOutcome()` (`confirmation-team.ts:913`), or `normalizeOutcome()` (`pending-reminder-runner.ts:139–142`).
   - Recording `no_answer` leaves `orders.status` unchanged (`pending`), and `isStillPending()` (`pending-reminder.ts:100`) keeps `no_answer` inside `pending` (`قيد الانتظار`).
   - Conversely, if an order has `orders.status = "pending"` and an unrecognized outcome value in `confirmation_outcomes`, `normalizeOutcome()` turns it into `null`, pushing it right back into `"بلا حالة واضحة"`.
4. **Non-Atomic Sequential Writes in `recordConfirmationOutcome()`:**
   - `confirmation_outcomes.upsert` (line 945) and `syncOrderStatusFromOutcome` (line 981) execute as two separate calls. If the second fails or `orders` lookup misses, `confirmation_outcomes` and `orders.status` diverge silently.
5. **Tracking Code vs. Pending Bucket Edge Case:**
   - `isStillPending()` (`pending-reminder.ts:104–110`) intentionally passes `in_redex: false, redex_tracking_code: null, redex_tracking_id: null` to `resolveOperationalOrderBucket()`, so an order with a tracking code whose `orders.status` is still `"pending"` stays in `قيد الانتظار`, **yet** `recordConfirmationOutcome()` (`confirmation-team.ts:918`) throws `409 Conflict` (`"لا يمكن تعديل حالة طلبية مشحونة أو منتهية"`) if `activeOrder.trackingCode` is truthy — trapping such orders permanently in the reminder loop with no way for staff to record an outcome!

---

## 4. Database Views, Triggers, and RPCs Check

Scanned all SQL migrations in `supabase/migrations/` and `migrations/`:
- **No DB view or RPC** defines `"pending"` or `"no outcome"` (`بلا حالة واضحة`).
- The only view is `public.public_site_settings`; the only RPC is `public.assign_product_categories(p_assignments JSONB)`; the only trigger is `trg_sync_orders_dual_columns` (`sync_orders_dual_columns()`).
- Table definition (`supabase/migrations/20261217_speardz_orvastore_full_bridge.sql:543–548`):
  ```sql
  CREATE TABLE IF NOT EXISTS public.confirmation_outcomes (
      order_id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL,
      outcome TEXT NOT NULL,
      recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  ```
  There is no `CHECK` constraint on `outcome` and no foreign key constraint on `order_id`, so adding `"postponed"` (or mapping `"postponed"` / `"no_answer"` cleanly) requires no destructive schema migration.
