"use client";

import Link from "next/link";

import { BarChart3, RefreshCw, Settings2, ShoppingBag, ShoppingCart } from "lucide-react";

import { OperationalPageHeader } from "@/app/(main)/dashboard/_components/operational-page-header";
import { AbandonedOrdersPanel } from "@/components/conversion/abandoned-orders-panel";
import { Badge as ReuiBadge } from "@/components/reui/badge";
import { PendingReminderKick } from "@/components/telegram/pending-reminder-kick";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  EcommerceOverviewProvider,
  useEcommerceOverview,
} from "../../ecommerce/_components/ecommerce-overview-context";
import { RecentOrders } from "../../ecommerce/_components/recent-orders";

function OrdersManagementContent({ workspace }: { workspace: "admin" | "member" }) {
  const { allOrders, isRefreshing, refreshAll, formattedToday } = useEcommerceOverview();
  const showAdminLinks = workspace === "admin";

  return (
    <div className="flex flex-col gap-5" dir="rtl">
      <OperationalPageHeader
        title="الطلبيات"
        subtitle="متابعة الطلبيات المسجلة والطلبيات المتروكة غير المكتملة في مساحة واحدة."
        meta={
          <>
            <ReuiBadge variant="secondary" size="lg" className="tabular-nums">
              {allOrders.length.toLocaleString("en-US")} طلبية مسجلة
            </ReuiBadge>
            <ReuiBadge variant="outline" size="lg" className="tabular-nums">
              {formattedToday}
            </ReuiBadge>
          </>
        }
        actions={
          <>
            {showAdminLinks ? (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/ecommerce" />}
                size="sm"
                variant="outline"
                className="gap-1.5"
              >
                <BarChart3 className="size-3.5" />
                <span>الرئيسية</span>
              </Button>
            ) : null}

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void refreshAll()}
              disabled={isRefreshing}
              className="gap-1.5"
              aria-label="تحديث الطلبيات"
            >
              <RefreshCw className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </Button>

            {showAdminLinks ? (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/settings" />}
                size="sm"
                variant="outline"
                className="gap-1.5"
              >
                <Settings2 className="size-3.5" />
                <span>الإعدادات</span>
              </Button>
            ) : null}
          </>
        }
      />

      <Tabs defaultValue="orders" className="w-full">
        <TabsList>
          <TabsTrigger value="orders" className="gap-1.5 text-xs">
            <ShoppingCart className="size-3.5" aria-hidden="true" />
            <span>الطلبيات المسجلة</span>
            <ReuiBadge variant="outline" size="xs" className="font-mono tabular-nums">
              {allOrders.length.toLocaleString("en-US")}
            </ReuiBadge>
          </TabsTrigger>
          <TabsTrigger value="abandoned" className="gap-1.5 text-xs">
            <ShoppingBag className="size-3.5 text-amber-600" aria-hidden="true" />
            <span>الطلبيات المتروكة</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="mt-4">
          <RecentOrders />
        </TabsContent>

        <TabsContent value="abandoned" className="mt-4">
          <AbandonedOrdersPanel mode={workspace} />
        </TabsContent>
      </Tabs>
      <PendingReminderKick />
    </div>
  );
}

export function OrdersManagementShell({ workspace = "admin" }: { workspace?: "admin" | "member" } = {}) {
  return (
    <EcommerceOverviewProvider>
      <OrdersManagementContent workspace={workspace} />
    </EcommerceOverviewProvider>
  );
}
