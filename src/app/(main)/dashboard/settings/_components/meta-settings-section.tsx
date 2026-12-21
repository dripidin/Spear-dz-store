"use client";

import * as React from "react";

import Link from "next/link";

import { Eye, EyeOff, Loader2, RefreshCw } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { orvaFetch } from "@/lib/orva-api";

export interface MetaPageOption {
  path: string;
  label: string;
}

export interface MetaActionFeedback {
  type: "success" | "error" | "info";
  message: string;
}

export interface MetaOutboxRow {
  id: string;
  eventName: string;
  eventId: string;
  orderId: string | null;
  status: string;
  attemptCount: number;
  maxAttempts: number;
  httpStatus: number | null;
  metaFbtraceId: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface MetaTestDiagnostic {
  apiVersion?: string;
  httpStatus?: number;
  eventsReceived?: number;
  fbtraceId?: string;
  testEventCode?: string;
  usdToDzdRate?: number;
  sampleOrderDzd?: number;
  sampleOrderUsd?: number;
}

export interface MetaInspectorDiagnostics {
  configSummary?: {
    pixelId?: string;
    hasCapiToken?: boolean;
    tokenSource?: string;
    tokenDecryptionHealth?: string;
    tokenDecryptionError?: string | null;
    encryptionKeyConfigured?: boolean;
    encryptionKeyStatus?: string;
    testEventCode?: string;
    capiEnabled?: boolean;
  };
  outboxHealth?: {
    available?: boolean;
    totalSampled?: number;
    byStatus?: Record<string, number>;
    dueRetryCount?: number;
    expiredLeaseCount?: number;
    lastSentAt?: string | null;
  };
  cronHealth?: {
    cronSecretConfigured?: boolean;
    endpoint?: string;
  };
}

interface MetaAdsCampaignRow {
  campaignId: string;
  campaignName: string;
  status: string;
  source: string;
  spendDzd: number;
  spendUsd: number | null;
  totalOrders: number;
}

export interface MetaSettingsSectionProps {
  enabled: boolean;
  onEnabledChange: (value: boolean) => void;
  capiEnabled: boolean;
  onCapiEnabledChange: (value: boolean) => void;
  pixelId: string;
  onPixelIdChange: (value: string) => void;
  capiToken: string;
  onCapiTokenChange: (value: string) => void;
  showToken: boolean;
  onToggleShowToken: () => void;
  hasSavedToken: boolean;
  tokenMask?: string;
  isPixelConfigured: boolean;
  testEventCode: string;
  onTestEventCodeChange: (value: string) => void;
  usdToDzdRate: string;
  onUsdToDzdRateChange: (value: string) => void;
  scope: "all" | "selected";
  onScopeChange: (value: "all" | "selected") => void;
  pages: string[];
  onPagesChange: React.Dispatch<React.SetStateAction<string[]>>;
  pageOptions: MetaPageOption[];
  saving: boolean;
  testing: boolean;
  feedback: MetaActionFeedback | null;
  testDiagnostic: MetaTestDiagnostic | null;
  outboxEvents: MetaOutboxRow[];
  inspectorDiag: MetaInspectorDiagnostics | null;
  outboxLoading: boolean;
  outboxBusyId: string | null;
  outboxFeedback: MetaActionFeedback | null;
  onSave: () => void;
  onTest: () => void;
  onClearPixelId: () => void;
  onClearToken: () => void;
  onRefreshOutbox: () => void;
  onFlushOutbox: () => void;
  onRetryOutboxEvent: (id: string) => void;
}

const TRACKED_EVENTS: ReadonlyArray<{ event: string; trigger: string }> = [
  { event: "PageView", trigger: "عند فتح صفحة من المتجر (المتصفح)" },
  { event: "ViewContent", trigger: "عند عرض صفحة منتج (المتصفح)" },
  { event: "InitiateCheckout", trigger: "عند بدء تعبئة نموذج الطلب (المتصفح)" },
  { event: "Purchase", trigger: "عند استلام طلب حقيقي أو استعادة طلب من السبام (المتصفح والخادم)" },
  { event: "OrderDelivered", trigger: "متوقف افتراضياً" },
];

const DOT_CLASS_BY_TONE: Record<"success" | "warning" | "destructive" | "muted", string> = {
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  muted: "bg-muted-foreground/50",
};

function StatusDotText({ tone, label }: { tone: "success" | "warning" | "destructive" | "muted"; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground text-xs">
      <span className={`inline-block size-1.5 shrink-0 rounded-full ${DOT_CLASS_BY_TONE[tone]}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

function getOutboxStatusDisplay(status: string): {
  tone: "success" | "warning" | "destructive" | "muted";
  label: string;
} {
  switch (status) {
    case "SENT":
      return { tone: "success", label: "مرسل" };
    case "PENDING":
    case "PROCESSING":
      return { tone: "warning", label: "معلّق" };
    case "RETRY_SCHEDULED":
      return { tone: "warning", label: "إعادة مجدولة" };
    case "PERMANENT_FAILED":
      return { tone: "destructive", label: "فاشل" };
    case "SKIPPED":
      return { tone: "muted", label: "متجاوز" };
    default:
      return { tone: "muted", label: status };
  }
}

function formatShortTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "—";
  return new Date(ts).toLocaleString("ar-DZ", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function MetaSettingsSection({
  enabled,
  onEnabledChange,
  capiEnabled,
  onCapiEnabledChange,
  pixelId,
  onPixelIdChange,
  capiToken,
  onCapiTokenChange,
  showToken,
  onToggleShowToken,
  hasSavedToken,
  tokenMask,
  isPixelConfigured,
  testEventCode,
  onTestEventCodeChange,
  usdToDzdRate,
  onUsdToDzdRateChange,
  scope,
  onScopeChange,
  pages,
  onPagesChange,
  pageOptions,
  saving,
  testing,
  feedback,
  testDiagnostic,
  outboxEvents,
  inspectorDiag,
  outboxLoading,
  outboxBusyId,
  outboxFeedback,
  onSave,
  onTest,
  onClearPixelId,
  onClearToken,
  onRefreshOutbox,
  onFlushOutbox,
  onRetryOutboxEvent,
}: MetaSettingsSectionProps) {
  const [adsLoading, setAdsLoading] = React.useState<boolean>(false);
  const [adsConnected, setAdsConnected] = React.useState<boolean>(false);
  const [adsCampaigns, setAdsCampaigns] = React.useState<MetaAdsCampaignRow[]>([]);
  const [adsLastSync, setAdsLastSync] = React.useState<string | null>(null);

  const loadAdsData = React.useCallback(async () => {
    setAdsLoading(true);
    try {
      const res = await orvaFetch("/api/integrations/meta-ads?timeRange=last_7d&limit=10", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
      });
      if (!res.ok) {
        setAdsConnected(false);
        setAdsCampaigns([]);
        return;
      }
      const data = await res.json().catch(() => null);
      if (data?.success && data.liveGraphConnected === true && Array.isArray(data.campaigns)) {
        const liveOnly = (data.campaigns as MetaAdsCampaignRow[]).filter((c) => c.source === "meta_graph_api");
        setAdsConnected(liveOnly.length > 0);
        setAdsCampaigns(liveOnly.slice(0, 10));
        setAdsLastSync(new Date().toISOString());
      } else {
        setAdsConnected(false);
        setAdsCampaigns([]);
        setAdsLastSync(new Date().toISOString());
      }
    } catch {
      setAdsConnected(false);
      setAdsCampaigns([]);
    } finally {
      setAdsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAdsData();
  }, [loadAdsData]);

  const byStatus = inspectorDiag?.outboxHealth?.byStatus ?? {};
  const sentCount = Number(byStatus.SENT ?? 0);
  const pendingCount = Number(byStatus.PENDING ?? 0) + Number(byStatus.RETRY_SCHEDULED ?? 0);
  const failedCount = Number(byStatus.PERMANENT_FAILED ?? 0);
  const recentEvents = outboxEvents.slice(0, 10);
  const resolvedConnectionStatus = (() => {
    if (isPixelConfigured && hasSavedToken) return { tone: "success" as const, label: "مضبوط" };
    if (isPixelConfigured) return { tone: "warning" as const, label: "رمز الوصول مفقود" };
    return { tone: "muted" as const, label: "غير مضبوط" };
  })();

  return (
    <div className="space-y-8" dir="rtl">
      {/* 1) Connection */}
      <section aria-labelledby="meta-connection-heading" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="meta-connection-heading" className="font-semibold text-base text-foreground">
            الاتصال
          </h2>
          <StatusDotText tone={resolvedConnectionStatus.tone} label={resolvedConnectionStatus.label} />
        </div>

        <div role="status" aria-live="polite">
          {feedback && (
            <Alert variant={feedback.type === "error" ? "destructive" : "default"}>
              <AlertTitle className="text-xs font-medium">{feedback.type === "error" ? "خطأ" : "تم"}</AlertTitle>
              <AlertDescription className="text-xs space-y-1">
                <p>{feedback.message}</p>
                {testDiagnostic && (
                  <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                    {[
                      testDiagnostic.apiVersion ? `API ${testDiagnostic.apiVersion}` : null,
                      testDiagnostic.httpStatus !== undefined ? `HTTP ${testDiagnostic.httpStatus}` : null,
                      testDiagnostic.eventsReceived !== undefined
                        ? `events_received=${testDiagnostic.eventsReceived}`
                        : null,
                      testDiagnostic.fbtraceId ? `trace=${testDiagnostic.fbtraceId}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <FieldSet>
          <FieldGroup>
            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel htmlFor="meta-pixel-id">معرّف البكسل (Pixel ID)</FieldLabel>
              </FieldContent>
              <div className="flex w-full shrink-0 items-center gap-2 @md/field-group:w-[420px]">
                <Input
                  id="meta-pixel-id"
                  type="text"
                  placeholder="1865890014396791"
                  value={pixelId}
                  onChange={(e) => onPixelIdChange(e.target.value)}
                  className="font-mono text-sm"
                  dir="ltr"
                />
                {isPixelConfigured && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onClearPixelId}
                    disabled={saving}
                    className="shrink-0 text-destructive hover:text-destructive"
                  >
                    حذف
                  </Button>
                )}
              </div>
            </Field>

            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel htmlFor="meta-capi-token">رمز الوصول (Access Token)</FieldLabel>
                {hasSavedToken && (
                  <FieldDescription className="text-start font-mono text-xs" dir="ltr">
                    {tokenMask && tokenMask.trim().length > 0 ? tokenMask : "••••••••"}
                  </FieldDescription>
                )}
              </FieldContent>
              <div className="flex w-full shrink-0 items-center gap-2 @md/field-group:w-[420px]">
                <Input
                  id="meta-capi-token"
                  type={showToken ? "text" : "password"}
                  autoComplete="off"
                  placeholder={hasSavedToken ? "EAAB... (new token)" : "EAAB..."}
                  value={capiToken}
                  onChange={(e) => onCapiTokenChange(e.target.value)}
                  className="font-mono text-sm"
                  dir="ltr"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={onToggleShowToken}
                  aria-label={showToken ? "إخفاء رمز الوصول" : "إظهار رمز الوصول"}
                  aria-pressed={showToken}
                >
                  {showToken ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </Button>
                {hasSavedToken && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onClearToken}
                    disabled={saving}
                    className="shrink-0 text-destructive hover:text-destructive"
                  >
                    حذف
                  </Button>
                )}
              </div>
            </Field>

            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel htmlFor="meta-usd-rate">سعر الدولار (DZD / USD)</FieldLabel>
                <FieldDescription className="text-start">يُستخدم لتحويل قيمة الطلب إلى الدولار.</FieldDescription>
              </FieldContent>
              <div className="w-full shrink-0 @md/field-group:w-[420px]">
                <Input
                  id="meta-usd-rate"
                  type="number"
                  min="1"
                  step="0.5"
                  placeholder="280"
                  value={usdToDzdRate}
                  onChange={(e) => onUsdToDzdRateChange(e.target.value)}
                  className="font-mono text-sm"
                  dir="ltr"
                />
              </div>
            </Field>

            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel htmlFor="meta-test-event-code">رمز اختبار الأحداث</FieldLabel>
                <FieldDescription className="text-start">اختياري لفحص Test Events.</FieldDescription>
              </FieldContent>
              <div className="w-full shrink-0 @md/field-group:w-[420px]">
                <Input
                  id="meta-test-event-code"
                  type="text"
                  placeholder="TEST12345"
                  value={testEventCode}
                  onChange={(e) => onTestEventCodeChange(e.target.value)}
                  className="font-mono text-sm"
                  dir="ltr"
                />
              </div>
            </Field>
          </FieldGroup>
        </FieldSet>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={onSave} disabled={saving}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            حفظ التغييرات
          </Button>
        </div>
      </section>

      <Separator />

      {/* 2) Tracking */}
      <section aria-labelledby="meta-tracking-heading" className="space-y-5">
        <h2 id="meta-tracking-heading" className="font-semibold text-base text-foreground">
          التتبع
        </h2>

        <FieldSet>
          <FieldGroup>
            <Field orientation="horizontal" className="items-center justify-between gap-4">
              <FieldContent>
                <FieldLabel htmlFor="meta-toggle" className="cursor-pointer">
                  بكسل المتصفح
                </FieldLabel>
              </FieldContent>
              <Switch id="meta-toggle" checked={enabled} onCheckedChange={onEnabledChange} />
            </Field>

            <Field orientation="horizontal" className="items-center justify-between gap-4">
              <FieldContent>
                <FieldLabel htmlFor="meta-capi-toggle" className="cursor-pointer">
                  أحداث الخادم (CAPI)
                </FieldLabel>
              </FieldContent>
              <Switch id="meta-capi-toggle" checked={capiEnabled} onCheckedChange={onCapiEnabledChange} />
            </Field>

            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel>نطاق التتبع</FieldLabel>
              </FieldContent>
              <div className="w-full space-y-3 @md/field-group:max-w-sm">
                <RadioGroup
                  value={scope}
                  onValueChange={(value) => {
                    if (value === "all" || value === "selected") onScopeChange(value);
                  }}
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="all" id="meta-scope-all" />
                    <Label htmlFor="meta-scope-all" className="cursor-pointer font-normal">
                      جميع صفحات المتجر
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="selected" id="meta-scope-selected" />
                    <Label htmlFor="meta-scope-selected" className="cursor-pointer font-normal">
                      صفحات محددة
                    </Label>
                  </div>
                </RadioGroup>

                {scope === "selected" && (
                  <div className="grid gap-2 pt-1">
                    {pageOptions.map((opt) => {
                      const isChecked = pages.includes(opt.path);
                      const checkboxId = `meta-page-${opt.path.replace(/[^a-z0-9]/gi, "-") || "home"}`;
                      return (
                        <div key={opt.path} className="flex items-center gap-2">
                          <Checkbox
                            id={checkboxId}
                            checked={isChecked}
                            onCheckedChange={(checked) => {
                              onPagesChange((prev) => {
                                if (checked === true) {
                                  return prev.includes(opt.path) ? prev : [...prev, opt.path];
                                }
                                return prev.filter((p) => p !== opt.path);
                              });
                            }}
                          />
                          <Label htmlFor={checkboxId} className="cursor-pointer text-sm font-normal">
                            {opt.label}
                          </Label>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </Field>
          </FieldGroup>
        </FieldSet>
      </section>

      <Separator />

      {/* 3) Events */}
      <section aria-labelledby="meta-events-heading" className="space-y-4">
        <h2 id="meta-events-heading" className="font-semibold text-base text-foreground">
          الأحداث
        </h2>

        <dl className="divide-y divide-border text-sm">
          {TRACKED_EVENTS.map((item) => (
            <div
              key={item.event}
              className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center sm:gap-4"
            >
              <dt className="text-start font-medium font-mono text-foreground text-xs">{item.event}</dt>
              <dd className="text-sm text-muted-foreground">{item.trigger}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Separator />

      {/* 4) Delivery log */}
      <section aria-labelledby="meta-log-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 id="meta-log-heading" className="font-semibold text-base text-foreground">
              سجل الإرسال
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              مرسل: {sentCount} · معلّق: {pendingCount} · فاشل: {failedCount}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onRefreshOutbox} disabled={outboxLoading}>
              <RefreshCw className={`size-3.5 ${outboxLoading ? "animate-spin" : ""}`} />
              تحديث
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onFlushOutbox}
              disabled={outboxBusyId === "__flush__"}
            >
              {outboxBusyId === "__flush__" && <Loader2 className="size-3.5 animate-spin" />}
              دفع المعلقة
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onTest} disabled={testing || !pixelId.trim()}>
              {testing && <Loader2 className="size-3.5 animate-spin" />}
              إرسال حدث اختبار
            </Button>
          </div>
        </div>

        <div role="status" aria-live="polite" className="space-y-2">
          {inspectorDiag?.configSummary?.tokenDecryptionHealth &&
            inspectorDiag.configSummary.tokenDecryptionHealth !== "healthy" &&
            inspectorDiag.configSummary.tokenDecryptionHealth !== "not_configured" && (
              <Alert variant="destructive">
                <AlertTitle className="text-xs font-medium">تعذر فك تشفير رمز الوصول</AlertTitle>
                <AlertDescription className="text-xs">
                  {inspectorDiag.configSummary.tokenDecryptionError ??
                    "تحقق من META_TOKEN_ENCRYPTION_KEY في متغيرات الخادم."}
                </AlertDescription>
              </Alert>
            )}
          {outboxFeedback && (
            <Alert variant={outboxFeedback.type === "error" ? "destructive" : "default"}>
              <AlertDescription className="text-xs">{outboxFeedback.message}</AlertDescription>
            </Alert>
          )}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الحدث</TableHead>
              <TableHead>الطلب</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead>HTTP</TableHead>
              <TableHead>الوقت</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recentEvents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-xs text-muted-foreground">
                  لا توجد أحداث مسجلة بعد.
                </TableCell>
              </TableRow>
            ) : (
              recentEvents.map((ev) => {
                const statusInfo = getOutboxStatusDisplay(ev.status);
                return (
                  <TableRow key={ev.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">
                      {ev.eventName}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground" dir="ltr">
                      {ev.orderId || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <StatusDotText tone={statusInfo.tone} label={statusInfo.label} />
                        {ev.status !== "SENT" && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            disabled={outboxBusyId === ev.id}
                            onClick={() => onRetryOutboxEvent(ev.id)}
                          >
                            {outboxBusyId === ev.id ? <Loader2 className="size-3 animate-spin" /> : "إعادة"}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums" dir="ltr">
                      {ev.httpStatus ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {formatShortTime(ev.createdAt)}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </section>

      <Separator />

      {/* 5) Ads data */}
      <section aria-labelledby="meta-ads-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 id="meta-ads-heading" className="font-semibold text-base text-foreground">
              بيانات الإعلانات
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <StatusDotText tone={adsConnected ? "success" : "muted"} label={adsConnected ? "متصل" : "غير متصل"} />
              {adsLastSync && <span className="tabular-nums">آخر مزامنة: {formatShortTime(adsLastSync)}</span>}
            </div>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={() => void loadAdsData()} disabled={adsLoading}>
            <RefreshCw className={`size-3.5 ${adsLoading ? "animate-spin" : ""}`} />
            تحديث
          </Button>
        </div>

        {adsConnected && adsCampaigns.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الحملة</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead>الإنفاق</TableHead>
                <TableHead>الطلبات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {adsCampaigns.map((c) => (
                <TableRow key={c.campaignId}>
                  <TableCell className="text-sm">{c.campaignName}</TableCell>
                  <TableCell>
                    <StatusDotText
                      tone={c.status === "ACTIVE" ? "success" : "muted"}
                      label={c.status === "ACTIVE" ? "نشطة" : "متوقفة"}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums" dir="ltr">
                    {c.spendDzd.toLocaleString("fr-DZ")} DZD
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums">{c.totalOrders}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 py-2">
            <p className="text-sm text-muted-foreground">حساب Meta Ads غير متصل بالواجهة البرمجية حالياً.</p>
            <Button nativeButton={false} render={<Link href="/dashboard/profitability" />} variant="outline" size="sm">
              ربط الحساب
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
