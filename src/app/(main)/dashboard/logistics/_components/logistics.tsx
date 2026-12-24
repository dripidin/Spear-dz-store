"use client";

import * as React from "react";

import dynamic from "next/dynamic";

import { AlertCircle, MapPin, RefreshCw } from "lucide-react";

import { OperationalPageHeader } from "@/app/(main)/dashboard/_components/operational-page-header";
import { Badge as ReuiBadge } from "@/components/reui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { resolveOriginHubInfo } from "@/data/geoalgeria/geo-helper";
import { fetchOrvaOrders, formatDzd, type OrvaOrder } from "@/lib/orva-api";
import { getWorkspaceOrdersRepository } from "@/lib/workspace/workspace-api";
import { useWorkspaceAudience, WorkspaceAudienceProvider } from "@/lib/workspace/workspace-audience";
import type { WorkspaceAudience } from "@/lib/workspace/workspace-types";

import { OrderSwitchDialog } from "../../ecommerce/_components/order-switch-dialog";
import type { OrderRow } from "../../ecommerce/_components/recent-orders-table/schema";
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

interface LogisticsOrder {
  id: string;
  date: string;
  customer: string;
  phone: string;
  wilaya: string;
  commune: string;
  deliveryType: string;
  status: string;
  total: string;
  shippingFee: string;
  priceNum?: number;
  in_redex: boolean;
  redex_tracking_code?: string;
  remarks: unknown[];
  isSwitched: boolean;
  courierId: string | null;
  courierName: string | null;
  originHub: string | number | null;
  rawOrder: Record<string, unknown>;
}

function isRemarkRecord(value: unknown): value is { event?: unknown; switch_status?: unknown } {
  return typeof value === "object" && value !== null;
}

function extractConversionsFromRemarks(remarks: unknown): { isSwitched: boolean } {
  if (!remarks) return { isSwitched: false };
  const list = Array.isArray(remarks) ? remarks : [remarks];
  for (const r of list) {
    if (isRemarkRecord(r)) {
      if (r.event === "ORDER_CONVERSION" || r.switch_status === "switched") {
        return { isSwitched: true };
      }
    } else if (typeof r === "string" && (r.includes("تحويل") || r.includes("ORDER_CONVERSION"))) {
      return { isSwitched: true };
    }
  }
  return { isSwitched: false };
}

function asHubValue(value: unknown): string | number | null {
  if (typeof value === "string" || typeof value === "number") return value;
  return null;
}

function readRawString(raw: Record<string, unknown>, key: string): string {
  const value = raw[key];
  return typeof value === "string" ? value : "";
}

function toOrderRow(order: LogisticsOrder): OrderRow {
  const namedProduct = readRawString(order.rawOrder, "product_name");
  const productName = namedProduct !== "" ? namedProduct : readRawString(order.rawOrder, "productName");
  return {
    id: order.id,
    date: order.date,
    customer: order.customer,
    phone: order.phone,
    wilaya: order.wilaya,
    commune: order.commune,
    deliveryType: order.deliveryType,
    status: order.status,
    total: order.total,
    items: productName,
    priceNum: order.priceNum ?? null,
    shippingFee: order.shippingFee,
    in_redex: order.in_redex,
    redex_tracking_code: order.redex_tracking_code,
    courierId: order.courierId,
    courierName: order.courierName,
    remarks: order.remarks,
    conversions: [],
    isSwitched: order.isSwitched,
    conversionCount: order.isSwitched ? 1 : 0,
    riskScore: 0,
    riskLevel: "low",
    riskDecision: "ALLOW",
    riskReasons: [],
    rawOrder: order.rawOrder,
  };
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
  const [orders, setOrders] = React.useState<LogisticsOrder[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [selectedWilayaCode, setSelectedWilayaCode] = React.useState<number | null>(null);
  const [selectedOrder, setSelectedOrder] = React.useState<LogisticsOrder | null>(null);
  const [couriers, setCouriers] = React.useState<CourierHubSummary[]>([]);
  const [storeOriginHub, setStoreOriginHub] = React.useState<number | string>(16);
  const [selectedHubCourierId, setSelectedHubCourierId] = React.useState<string>("auto");
  const shipmentsTableRef = React.useRef<HTMLDivElement>(null);

  // Switch Order Dialog State
  const [switchDialogOpen, setSwitchDialogOpen] = React.useState(false);
  const [orderToSwitch, setOrderToSwitch] = React.useState<LogisticsOrder | null>(null);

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
        setSelectedOrder((previous) => mapped.find((order) => order.id === previous?.id) ?? mapped[0] ?? null);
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

    void Promise.all([
      fetch("/api/couriers", { credentials: "same-origin", cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch("/api/admin-settings", { credentials: "same-origin", cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([couriersPayload, settingsPayload]) => {
        if (!active) return;
        if (Array.isArray(couriersPayload?.couriers)) {
          setCouriers(couriersPayload.couriers);
        }
        const settingsHub =
          settingsPayload?.settings?.store?.originHubWilayaCode ?? settingsPayload?.settings?.store?.originHub;
        if (settingsHub !== undefined && settingsHub !== null && String(settingsHub).trim() !== "") {
          setStoreOriginHub(settingsHub);
        }
      })
      .catch(() => undefined);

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
      const orderCourierId = String(selectedOrder.courierId ?? selectedOrder.rawOrder.courier_id ?? "").toLowerCase();
      const orderCourierName = String(
        selectedOrder.courierName ?? selectedOrder.rawOrder.courier_name ?? "",
      ).toLowerCase();
      const matchedCourier = couriers.find(
        (c) =>
          (orderCourierId && c.id.toLowerCase() === orderCourierId) ||
          (orderCourierName && c.name.toLowerCase() === orderCourierName),
      );
      const matchedCourierHub = matchedCourier?.originHub ?? matchedCourier?.config?.originHub;
      if (matchedCourierHub) return matchedCourierHub;

      const orderExplicitHub =
        selectedOrder.originHub ??
        asHubValue(selectedOrder.rawOrder.origin_hub) ??
        asHubValue(selectedOrder.rawOrder.originHub);
      if (orderExplicitHub) return orderExplicitHub;
    }

    const defaultCourier = couriers.find((c) => c.isDefault) ?? couriers.find((c) => c.isActive);
    const defaultCourierHub = defaultCourier?.originHub ?? defaultCourier?.config?.originHub;
    return defaultCourierHub ?? storeOriginHub ?? 16;
  }, [selectedHubCourierId, couriers, selectedOrder, storeOriginHub]);

  const activeOriginHubInfo = React.useMemo(() => resolveOriginHubInfo(effectiveOriginHubRaw), [effectiveOriginHubRaw]);

  const courierHubOptions = React.useMemo(() => {
    const options = [{ value: "auto", label: "المركز التلقائي (حسب شركة التوصيل)" }];
    if (couriers.length === 0) return options;
    return [
      ...options,
      ...couriers.map((c) => {
        const hub = resolveOriginHubInfo(c.originHub ?? c.config?.originHub ?? storeOriginHub);
        return {
          value: c.id,
          label: `${c.nameAr ?? c.name} — ${hub.name_ar} (${String(hub.code).padStart(2, "0")})`,
        };
      }),
    ];
  }, [couriers, storeOriginHub]);

  const selectLogisticsOrder = (orderId: string) => {
    const full = orders.find((order) => order.id === orderId);
    if (full) setSelectedOrder(full);
  };

  const handleOpenSwitch = (ord: { id: string }) => {
    const full = orders.find((order) => order.id === ord.id) ?? selectedOrder;
    if (!full) return;
    setOrderToSwitch(full);
    setSwitchDialogOpen(true);
  };

  const handleOrderSwitched = (updatedOrder: OrderRow) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === updatedOrder.id
          ? {
              ...order,
              status: updatedOrder.status,
              wilaya: updatedOrder.wilaya,
              commune: updatedOrder.commune,
              deliveryType: updatedOrder.deliveryType,
              isSwitched: true,
              remarks: Array.isArray(updatedOrder.remarks) ? updatedOrder.remarks : order.remarks,
            }
          : order,
      ),
    );
    if (selectedOrder && selectedOrder.id === updatedOrder.id) {
      setSelectedOrder({
        ...selectedOrder,
        status: updatedOrder.status,
        wilaya: updatedOrder.wilaya,
        commune: updatedOrder.commune,
        deliveryType: updatedOrder.deliveryType,
        isSwitched: true,
        remarks: Array.isArray(updatedOrder.remarks) ? updatedOrder.remarks : selectedOrder.remarks,
      });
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
      <OperationalPageHeader
        title="الشحن والولايات"
        subtitle="توزيع الشحنات عبر 69 ولاية، اختيار مركز الانطلاق، وتتبع بوليصات التوصيل."
        meta={
          <ReuiBadge variant="outline" size="lg" className="max-w-full gap-1 overflow-hidden">
            <MapPin className="size-3 shrink-0 text-primary" />
            <span className="truncate">مركز الانطلاق: {activeOriginHubInfo.label}</span>
          </ReuiBadge>
        }
        actions={
          <>
            {couriers.length > 0 ? (
              <Select
                items={courierHubOptions}
                value={selectedHubCourierId}
                onValueChange={(value) => {
                  if (value) setSelectedHubCourierId(value);
                }}
              >
                <SelectTrigger
                  size="sm"
                  aria-label="اختيار مركز انطلاق شركة التوصيل"
                  className="w-full text-xs sm:w-60"
                >
                  <SelectValue placeholder="المركز التلقائي" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {courierHubOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value} className="text-xs">
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : null}
            <Button size="sm" variant="outline" onClick={fetchOrders} disabled={isLoading} className="gap-1.5">
              <RefreshCw className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>تحديث الشحنات</span>
            </Button>
          </>
        }
      />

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
      {isLoading && orders.length === 0 && !loadError ? (
        <div
          className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6"
          role="status"
          aria-busy="true"
          aria-label="جارٍ تحميل إحصائيات الشحن"
        >
          {[1, 2, 3, 4, 5, 6].map((slot) => (
            <Skeleton key={`stat-skeleton-${slot}`} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <DeliveryStatsStrip orders={orders} />
      )}

      {/* 2. Interactive Map & Selected Shipment Details (Section 3.2 & 3.3) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Algeria Map (8 columns on lg) */}
        <div className="min-w-0 lg:col-span-8">
          <AlgeriaMap
            orders={orders}
            selectedWilayaCode={selectedWilayaCode}
            onSelectWilaya={handleSelectWilaya}
            selectedOrder={selectedOrder}
            onSelectOrder={(order) => selectLogisticsOrder(order.id)}
            originHub={activeOriginHubInfo.code}
          />
        </div>

        {/* Selected Shipment & Route Details (4 columns on lg) */}
        <div className="h-full min-w-0 lg:col-span-4 lg:min-h-[520px]">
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
          selectedOrderId={selectedOrder?.id ?? null}
          onSelectOrder={(ord) => selectLogisticsOrder(ord.id)}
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
          order={toOrderRow(orderToSwitch)}
          open={switchDialogOpen}
          onOpenChange={setSwitchDialogOpen}
          onOrderSwitched={handleOrderSwitched}
          allOrders={orders.map(toOrderRow)}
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

function toLogisticsOrder(order: OrvaOrder): LogisticsOrder {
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
    redex_tracking_code: order.redexTrackingCode ?? undefined,
    remarks: order.remarks,
    isSwitched,
    courierId: order.courierId ?? null,
    courierName: order.courierName ?? null,
    originHub: asHubValue(order.raw.origin_hub) ?? asHubValue(order.raw.originHub),
    rawOrder: order.raw,
  };
}
