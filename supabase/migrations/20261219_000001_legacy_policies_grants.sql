-- Generated strictly from SOURCE (whicjuopxnwhoxqgkrnf) pg_policies and information_schema.role_table_grants
-- Scope: 27 legacy tables in schema public ONLY (21 bridge tables untouched).

BEGIN;

-- ============================================================================
-- 1. RLS Policies from SOURCE pg_policies (30 policies across 27 legacy tables)
-- ============================================================================

DROP POLICY IF EXISTS "Service role full access on abandoned_orders" ON public."abandoned_orders";
CREATE POLICY "Service role full access on abandoned_orders" ON public."abandoned_orders"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on ad_spend_snapshots" ON public."ad_spend_snapshots";
CREATE POLICY "Service role full access on ad_spend_snapshots" ON public."ad_spend_snapshots"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on admin_session_revocations" ON public."admin_session_revocations";
CREATE POLICY "Service role full access on admin_session_revocations" ON public."admin_session_revocations"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on audit_logs" ON public."audit_logs";
CREATE POLICY "Service role full access on audit_logs" ON public."audit_logs"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on confirmation_team" ON public."confirmation_team";
CREATE POLICY "Service role full access on confirmation_team" ON public."confirmation_team"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on courier_api_logs" ON public."courier_api_logs";
CREATE POLICY "Service role full access on courier_api_logs" ON public."courier_api_logs"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on courier_configurations" ON public."courier_configurations";
CREATE POLICY "Service role full access on courier_configurations" ON public."courier_configurations"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on courier_stop_desks" ON public."courier_stop_desks";
CREATE POLICY "Service role full access on courier_stop_desks" ON public."courier_stop_desks"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on tracking events" ON public."courier_tracking_events";
CREATE POLICY "Service role full access on tracking events" ON public."courier_tracking_events"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on customers" ON public."customers";
CREATE POLICY "Service role full access on customers" ON public."customers"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on inventory" ON public."inventory";
CREATE POLICY "Service role full access on inventory" ON public."inventory"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on order_conversions" ON public."order_conversions";
CREATE POLICY "Service role full access on order_conversions" ON public."order_conversions"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on order_items" ON public."order_items";
CREATE POLICY "Service role full access on order_items" ON public."order_items"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on status history" ON public."order_status_history";
CREATE POLICY "Service role full access on status history" ON public."order_status_history"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on order_timeline_events" ON public."order_timeline_events";
CREATE POLICY "Service role full access on order_timeline_events" ON public."order_timeline_events"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon order insertion" ON public."orders";
CREATE POLICY "Allow anon order insertion" ON public."orders"
  AS PERMISSIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on orders" ON public."orders";
CREATE POLICY "Service role full access on orders" ON public."orders"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read active products" ON public."products";
CREATE POLICY "Allow public read active products" ON public."products"
  AS PERMISSIVE
  FOR SELECT
  TO public
  USING ((active = true));

DROP POLICY IF EXISTS "Service role full access on products" ON public."products";
CREATE POLICY "Service role full access on products" ON public."products"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon rate limit insert" ON public."rate_limits";
CREATE POLICY "Allow anon rate limit insert" ON public."rate_limits"
  AS PERMISSIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon rate limit select" ON public."rate_limits";
CREATE POLICY "Allow anon rate limit select" ON public."rate_limits"
  AS PERMISSIVE
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role full access on rate_limits" ON public."rate_limits";
CREATE POLICY "Service role full access on rate_limits" ON public."rate_limits"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on reconciliation_imports" ON public."reconciliation_imports";
CREATE POLICY "Service role full access on reconciliation_imports" ON public."reconciliation_imports"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on reconciliation_rows" ON public."reconciliation_rows";
CREATE POLICY "Service role full access on reconciliation_rows" ON public."reconciliation_rows"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on risk_events" ON public."risk_events";
CREATE POLICY "Service role full access on risk_events" ON public."risk_events"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read active tariffs" ON public."shipping_tariffs";
CREATE POLICY "Allow public read active tariffs" ON public."shipping_tariffs"
  AS PERMISSIVE
  FOR SELECT
  TO anon, authenticated
  USING ((active = true));

DROP POLICY IF EXISTS "Service role full access on tariffs" ON public."shipping_tariffs";
CREATE POLICY "Service role full access on tariffs" ON public."shipping_tariffs"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on site_settings" ON public."site_settings";
CREATE POLICY "Service role full access on site_settings" ON public."site_settings"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on team_chat_messages" ON public."team_chat_messages";
CREATE POLICY "Service role full access on team_chat_messages" ON public."team_chat_messages"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access on watchlist" ON public."watchlist";
CREATE POLICY "Service role full access on watchlist" ON public."watchlist"
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 2. Revoke extra default grants on legacy tables (TARGET vs SOURCE diff)
-- ============================================================================

REVOKE ALL ON TABLE public."contact_messages" FROM anon, authenticated;
REVOKE ALL ON TABLE public."storefront_config" FROM anon, authenticated;

COMMIT;
