"use client";

import * as React from "react";

import dynamic from "next/dynamic";

import { AlertCircle, Forklift, MapPin, RefreshCw } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { resolveOriginHubInfo } from "@/data/geoalgeria/geo-helper";
import { fetchOrvaOrders, formatDzd, type OrvaOrder } from "@/lib/orva-api";
import { getWorkspaceOrdersRepository } from "@/lib/workspace/workspace-api";
import { useWorkspaceAudience, WorkspaceAudienceProvider } from "@/lib/workspace/workspace-audience";
import type { WorkspaceAudience } from "@/lib/workspace/workspace-types";

import { OrderSwitchDialog } from "../../ecommerce/_components/order-switch-dialog";
import { DeliveryStatsStrip } from "./delivery-stats-strip";
import { SelectedShipmentSummary } from "./selected-shipment-summary";
import { ShipmentDetailsCard } from "./shipment-details-card";
import { ShipmentTrackingDetails } from "./shipment-tracking-details";
import { ShipmentsTable } from "./shipments-table";

const AlgeriaMap = dynamic(() => import("./algeria-map").then((mod) => mod.AlgeriaMap), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      className="h-[520px] w-full animate-pulse rounded-xl border bg-muted/40"
      aria-label="جاري تحميل خريطة الجزائر"
    />
  ),
});

function extractConversionsFromRemarks(remarks: any): { isSwitched: boolean } {
  if (!remarks) return { isSwitched: false };
  const list = Array.isArray(remarks) ? remarks : [remarks];
  for (const r of list) {
    if (typeof r === "object" && r !== null) {
      if (r.event === "ORDER_CONVERSION" || r.switch_status === "switched") {
        return { isSwitched: true };
      }
    } else if (typeof r === "string" && (r.includes("تحويل") || r.includes("ORDER_CONVERSION"))) {
      return { isSwitched: true };
    }
  }
  return { isSwitched: false };
}

interface CourierHubSummary {
  id: string;
  name: string;
  nameAr?: string;
  isDefault?: boolean;
  isActive?: boolean;
  originHub?: string | null;
  config?: { originHub?: string | null };
}

function LogisticsWorkspace() {
  const audience = useWorkspaceAudience();
  const [orders, setOrders] = React.useState<any[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [selectedWilayaCode, setSelectedWilayaCode] = React.useState<number | null>(null);
  const [selectedOrder, setSelectedOrder] = React.useState<any | null>(null);
  const [couriers, setCouriers] = React.useState<CourierHubSummary[]>([]);
  const [storeOriginHub, setStoreOriginHub] = React.useState<number | string>(16);
  const [selectedHubCourierId, setSelectedHubCourierId] = React.useState<string>("auto");
  const shipmentsTableRef = React.useRef<HTMLDivElement>(null);

  // Switch Order Dialog State
  const [switchDialogOpen, setSwitchDialogOpen] = React.useState(false);
  const [orderToSwitch, setOrderToSwitch] = React.useState<any | null>(null);

  // Fetch orders with stable function reference and unmount protection
  const isMountedRef = React.useRef(true);
  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchOrders = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const liveOrders =
        audience === "member" ? await getWorkspaceOrdersRepository("member").getOrders() : await fetchOrvaOrders();
      const mapped = liveOrders.map(toLogisticsOrder);
      if (isMountedRef.current) {
        setOrders(mapped);
        setSelectedOrder((previous: any) => mapped.find((order) => order.id === previous?.id) || mapped[0] || null);
      }
    } catch (reason) {
      if (isMountedRef.current) {
        setOrders([]);
        setSelectedOrder(null);
        setLoadError(reason instanceof Error ? reason.message : "تعذر تحميل الشحنات.");
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [audience]);

  React.useEffect(() => {
    void fetchOrders();

    const handleSync = () => void fetchOrders();
    window.addEventListener("orva:orders-updated", handleSync);
    window.addEventListener("orva:repository-mode-changed", handleSync);
    return () => {
      window.removeEventListener("orva:orders-updated", handleSync);
      window.removeEventListener("orva:repository-mode-changed", handleSync);
    };
  }, [fetchOrders]);

  React.useEffect(() => {
    let active = true;
    if (audience === "member") return;

    Promise.all([
      fetch("/api/couriers", { credentials: "same-origin", cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch("/api/admin-settings", { credentials: "same-origin", cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ]).then(([couriersPayload, settingsPayload]) => {
      if (!active) return;
      if (Array.isArray(couriersPayload?.couriers)) {
        setCouriers(couriersPayload.couriers);
      }
      const settingsHub =
        settingsPayload?.settings?.store?.originHubWilayaCode ?? settingsPayload?.settings?.store?.originHub;
      if (settingsHub !== undefined && settingsHub !== null && String(settingsHub).trim() !== "") {
        setStoreOriginHub(settingsHub);
      }
    });

    return () => {
      active = false;
    };
  }, [audience]);

  const effectiveOriginHubRaw = React.useMemo(() => {
    if (selectedHubCourierId !== "auto") {
      const picked = couriers.find((c) => c.id === selectedHubCourierId);
      const pickedHub = picked?.originHub ?? picked?.config?.originHub;
      if (pickedHub) return pickedHub;
    }

    if (selectedOrder) {
      const orderCourierId = String(selectedOrder.courierId || selectedOrder.rawOrder?.courier_id || "").toLowerCase();
      const orderCourierName = String(selectedOrder.courierName || selectedOrder.rawOrder?.courier_name || "").toLowerCase();
      const matchedCourier = couriers.find(
        (c) =>
          (orderCourierId && c.id.toLowerCase() === orderCourierId) ||
          (orderCourierName && c.name.toLowerCase() === orderCourierName),
      );
      const matchedCourierHub = matchedCourier?.originHub ?? matchedCourier?.config?.originHub;
      if (matchedCourierHub) return matchedCourierHub;

      const orderExplicitHub = selectedOrder.originHub ?? selectedOrder.rawOrder?.origin_hub ?? selectedOrder.rawOrder?.originHub;
      if (orderExplicitHub) return orderExplicitHub;
    }

    const defaultCourier = couriers.find((c) => c.isDefault) ?? couriers.find((c) => c.isActive);
    const defaultCourierHub = defaultCourier?.originHub ?? defaultCourier?.config?.originHub;
    return defaultCourierHub || storeOriginHub || 16;
  }, [selectedHubCourierId, couriers, selectedOrder, storeOriginHub]);

  const activeOriginHubInfo = React.useMemo(
    () => resolveOriginHubInfo(effectiveOriginHubRaw),
    [effectiveOriginHubRaw],
  );

  const handleOpenSwitch = (ord: any) => {
    setOrderToSwitch(ord);
    setSwitchDialogOpen(true);
  };

  const handleOrderSwitched = (updatedOrder: any) => {
    setOrders((prev) => prev.map((o) => (o.id === updatedOrder.id ? { ...o, ...updatedOrder, isSwitched: true } : o)));
    if (selectedOrder && selectedOrder.id === updatedOrder.id) {
      setSelectedOrder({ ...selectedOrder, ...updatedOrder, isSwitched: true });
    }
    void fetchOrders();
  };

  const handleSelectWilaya = React.useCallback((code: number | null) => {
    const normalizedCode = code === null ? null : Number(code);
    setSelectedWilayaCode(Number.isInteger(normalizedCode) ? normalizedCode : null);
    setSelectedOrder(null);

    if (normalizedCode !== null && Number.isInteger(normalizedCode)) {
      window.requestAnimationFrame(() => {
        shipmentsTableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, []);

  return (
    <div className="flex flex-col gap-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b pb-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground flex items-center gap-2.5">
              <Forklift className="size-6 text-primary" />
              <span>اللوجستيك</span>
            </h1>
          </div>
          <p className="text-muted-foreground text-xs sm:text-sm">
            نظام لوجستي متكامل لإدارة وجهات الشحن، وحساب المسافات الجغرافية، وتتبع بوليصات التوصيل عبر 69 ولاية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="h-8 gap-1.5 px-2.5 text-xs font-medium">
            <MapPin className="size-3.5 text-amber-600" />
            <span>مركز الانطلاق: {activeOriginHubInfo.label}</span>
          </Badge>
          {couriers.length > 0 && (
            <select
              aria-label="اختيار مركز انطلاق شركة التوصيل"
              value={selectedHubCourierId}
              onChange={(e) => setSelectedHubCourierId(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
            >
              <option value="auto">المركز التلقائي (حسب شركة التوصيل)</option>
              {couriers.map((c) => {
                const hub = resolveOriginHubInfo(c.originHub ?? c.config?.originHub ?? storeOriginHub);
                return (
                  <option key={c.id} value={c.id}>
                    {c.nameAr || c.name} — {hub.name_ar} ({String(hub.code).padStart(2, "0")})
                  </option>
                );
              })}
            </select>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={fetchOrders}
            disabled={isLoading}
            className="h-8 gap-1.5 text-xs font-semibold"
          >
            <RefreshCw className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>تحديث الشحنات</span>
          </Button>
        </div>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>بيانات الشحن غير متاحة</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void fetchOrders()} disabled={isLoading}>
              إعادة المحاولة
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* 1. Delivery Statistics Cards (Section 3.1) */}
      <DeliveryStatsStrip orders={orders} />

      {/* 2. Interactive Map & Selected Shipment Details (Section 3.2 & 3.3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Algeria Map (8 columns on lg) */}
        <div className="min-w-0 lg:col-span-8">
          <AlgeriaMap
            orders={orders}
            selectedWilayaCode={selectedWilayaCode}
            onSelectWilaya={handleSelectWilaya}
            selectedOrder={selectedOrder}
            onSelectOrder={(order) => setSelectedOrder(order)}
            originHub={activeOriginHubInfo.code}
          />
        </div>

        {/* Selected Shipment & Route Details (4 columns on lg) */}
        <div className="min-w-0 lg:col-span-4 h-full lg:min-h-[520px]">
          <ShipmentDetailsCard
            order={selectedOrder}
            onClose={() => setSelectedOrder(null)}
            onOpenSwitch={handleOpenSwitch}
          />
        </div>
      </div>

      {/* 3. Shipments Management Table (Section 5) */}
      <div ref={shipmentsTableRef} id="shipments-table" className="scroll-mt-4">
        <ShipmentsTable
          orders={orders}
          selectedOrderId={selectedOrder?.id || null}
          onSelectOrder={(ord) => setSelectedOrder(ord)}
          selectedWilayaCode={selectedWilayaCode}
          onSelectWilaya={handleSelectWilaya}
        />
      </div>

      {selectedOrder && <SelectedShipmentSummary order={selectedOrder} />}

      {/* 4. Detailed EcoTrack tracking for the selected shipment */}
      {selectedOrder && <ShipmentTrackingDetails order={selectedOrder} />}

      {/* Switch Order Dialog */}
      {orderToSwitch && (
        <OrderSwitchDialog
          order={orderToSwitch}
          open={switchDialogOpen}
          onOpenChange={setSwitchDialogOpen}
          onOrderSwitched={handleOrderSwitched}
          allOrders={orders}
        />
      )}
    </div>
  );
}

export function Logistics({ workspace = "admin" }: { workspace?: WorkspaceAudience }) {
  return (
    <WorkspaceAudienceProvider audience={workspace}>
      <LogisticsWorkspace />
    </WorkspaceAudienceProvider>
  );
}

function toLogisticsOrder(order: OrvaOrder) {
  const { isSwitched } = extractConversionsFromRemarks(order.remarks);
  return {
    id: order.id,
    date: order.createdAt ?? "",
    customer: order.customer ?? "",
    phone: order.phone ?? "",
    wilaya: order.wilaya ?? "",
    commune: order.commune ?? "",
    deliveryType: order.deliveryType ?? "",
    status: order.status,
    total: formatDzd(order.grandTotalDzd),
    shippingFee: formatDzd(order.shippingDzd),
    priceNum: order.priceDzd ?? undefined,
    in_redex: order.inRedex,
    redex_tracking_code: order.redexTrackingCode,
    remarks: order.remarks,
    isSwitched,
    courierId: order.courierId ?? null,
    courierName: order.courierName ?? null,
    originHub: (order.raw?.origin_hub as string | undefined) ?? (order.raw?.originHub as string | undefined) ?? null,
    rawOrder: order.raw,
  };
}
