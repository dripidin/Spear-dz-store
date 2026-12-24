"use client";

import * as React from "react";

import { AlertTriangle, CheckCircle2, Package, ShieldCheck, Truck } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface DeliveryStatsOrder {
  status: string;
  in_redex?: boolean;
  redex_tracking_code?: string | null;
}

interface DeliveryStatsProps {
  orders: DeliveryStatsOrder[];
}

export function DeliveryStatsStrip({ orders }: DeliveryStatsProps) {
  const stats = React.useMemo(() => {
    let pending = 0;
    let confirmed = 0;
    let shipped = 0;
    let delivered = 0;
    let returned = 0;
    let inRedex = 0;

    orders.forEach((o) => {
      const s = (o.status ?? "").toLowerCase();
      if (s === "delivered") delivered++;
      else if (s === "shipped" || o.in_redex) shipped++;
      else if (s === "confirmed") confirmed++;
      else if (s.includes("retour") || s.includes("مرتجع") || s.includes("refus") || s === "returned") returned++;
      else pending++;

      if (o.in_redex || (o.redex_tracking_code && o.redex_tracking_code.length > 0)) {
        inRedex++;
      }
    });

    return {
      total: orders.length,
      pending,
      confirmed,
      shipped,
      delivered,
      returned,
      inRedex,
      deliverySuccessRate: orders.length > 0 ? Math.round((delivered / orders.length) * 100) : 0,
    };
  }, [orders]);

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6" dir="rtl">
      {/* 1. Total Orders */}
      <Card className="min-w-0 border-border shadow-xs">
        <CardHeader className="p-3.5 pb-1">
          <CardDescription className="font-medium text-[11px] text-muted-foreground">
            إجمالي شحنات التوصيل
          </CardDescription>
          <CardTitle className="font-bold font-mono text-foreground text-xl">{stats.total}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-1 p-3.5 pt-1 text-[10px] text-muted-foreground">
          <Package className="size-3 text-primary" />
          <span>الطلبات المسجلة بالنظام</span>
        </CardContent>
      </Card>

      {/* 2. Confirmed Orders */}
      <Card className="min-w-0 border-border shadow-xs">
        <CardHeader className="p-3.5 pb-1">
          <CardDescription className="font-medium text-[11px] text-muted-foreground">
            مؤكدة وجاهزة للشحن
          </CardDescription>
          <CardTitle className="font-bold font-mono text-blue-600 text-xl dark:text-blue-400">
            {stats.confirmed}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-1 p-3.5 pt-1 text-[10px] text-muted-foreground">
          <CheckCircle2 className="size-3 text-blue-500" />
          <span>تم تأكيد الهاتف والعنوان</span>
        </CardContent>
      </Card>

      {/* 3. Shipped Orders */}
      <Card className="min-w-0 border-border shadow-xs">
        <CardHeader className="p-3.5 pb-1">
          <CardDescription className="font-medium text-[11px] text-muted-foreground">مشحونة قيد النقل</CardDescription>
          <CardTitle className="font-bold font-mono text-amber-600 text-xl dark:text-amber-400">
            {stats.shipped}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-1 p-3.5 pt-1 text-[10px] text-muted-foreground">
          <Truck className="size-3 text-amber-500" />
          <span>في طريقها للولايات</span>
        </CardContent>
      </Card>

      {/* 4. Delivered Orders */}
      <Card className="min-w-0 border-border shadow-xs">
        <CardHeader className="p-3.5 pb-1">
          <CardDescription className="font-medium text-[11px] text-muted-foreground">
            تم تسليمها بنجاح (COD)
          </CardDescription>
          <CardTitle className="font-bold font-mono text-green-600 text-xl dark:text-green-400">
            {stats.delivered}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-1 p-3.5 pt-1 text-[10px] text-muted-foreground">
          <CheckCircle2 className="size-3 text-green-500" />
          <span>تحصيل مؤكد ({stats.deliverySuccessRate}%)</span>
        </CardContent>
      </Card>

      {/* 5. Returned / Refused */}
      <Card className="min-w-0 border-border shadow-xs">
        <CardHeader className="p-3.5 pb-1">
          <CardDescription className="font-medium text-[11px] text-muted-foreground">
            شحنات مرتجعة / مرفوضة
          </CardDescription>
          <CardTitle className="font-bold font-mono text-red-600 text-xl dark:text-red-400">{stats.returned}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-1 p-3.5 pt-1 text-[10px] text-muted-foreground">
          <AlertTriangle className="size-3 text-red-500" />
          <span>متاحة لـ Switch Order</span>
        </CardContent>
      </Card>

      {/* 6. In Redex Courier */}
      <Card className="min-w-0 border-border shadow-xs">
        <CardHeader className="p-3.5 pb-1">
          <CardDescription className="font-medium text-[11px] text-muted-foreground">مسجلة لدى Redex</CardDescription>
          <CardTitle className="font-bold font-mono text-primary text-xl">{stats.inRedex}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-1 p-3.5 pt-1 text-[10px] text-muted-foreground">
          <ShieldCheck className="size-3 text-primary" />
          <span>تحمل كود بوليصة Redex</span>
        </CardContent>
      </Card>
    </div>
  );
}
