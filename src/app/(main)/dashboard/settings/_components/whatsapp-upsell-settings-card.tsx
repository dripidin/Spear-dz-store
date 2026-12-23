"use client";

import * as React from "react";

import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_UPSELL_SETTINGS, type UpsellSettingsConfig } from "@/lib/conversion/upsell-config";
import {
  buildSupportWhatsAppMeUrl,
  DEFAULT_WHATSAPP_SETTINGS,
  DEFAULT_WHATSAPP_TEMPLATES,
  normalizeAlgerianPhoneForWhatsApp,
  renderWhatsAppTemplate,
  type WhatsAppSettingsConfig,
} from "@/lib/conversion/whatsapp-config";

interface WhatsAppUpsellSettingsCardProps {
  whatsapp: WhatsAppSettingsConfig;
  upsell: UpsellSettingsConfig;
  saving: boolean;
  feedback: { type: "success" | "error"; message: string } | null;
  onSave: (next: { whatsapp: WhatsAppSettingsConfig; upsell: UpsellSettingsConfig }) => Promise<void>;
  onClearCloudToken: () => Promise<void>;
}

export function WhatsAppUpsellSettingsCard({
  whatsapp,
  upsell,
  saving,
  feedback,
  onSave,
  onClearCloudToken,
}: WhatsAppUpsellSettingsCardProps) {
  const [wa, setWa] = React.useState<WhatsAppSettingsConfig>(whatsapp);
  const [up, setUp] = React.useState<UpsellSettingsConfig>(upsell);
  const [cloudTesting, setCloudTesting] = React.useState(false);
  const [waTestResult, setWaTestResult] = React.useState<{ type: "success" | "error"; message: string } | null>(null);

  React.useEffect(() => {
    setWa(whatsapp);
  }, [whatsapp]);

  React.useEffect(() => {
    setUp(upsell);
  }, [upsell]);

  const updateTemplate = (key: keyof WhatsAppSettingsConfig["templates"], val: string) => {
    setWa((prev) => ({
      ...prev,
      templates: {
        ...prev.templates,
        [key]: val,
      },
    }));
  };

  const cloudReady = Boolean(
    wa.cloudApiEnabled && wa.cloudPhoneNumberId.trim() && (wa.cloudAccessToken?.trim() || wa.hasCloudAccessToken),
  );
  const normalizedSupportPhone = normalizeAlgerianPhoneForWhatsApp(wa.businessPhoneNumber) ?? "213784443486";
  const hasLegacyOrvaBranding =
    wa.templates.confirm.includes("ORVA") ||
    wa.templates.abandoned.includes("ORVA") ||
    up.offerPackId === "ORVA_UPSELL_ADDON" ||
    up.offerImageUrl.includes("orva-logo");

  const handleApplySpearBranding = async () => {
    const cleanedWa: WhatsAppSettingsConfig = {
      ...wa,
      businessPhoneNumber: normalizedSupportPhone,
      templates: {
        ...DEFAULT_WHATSAPP_TEMPLATES,
      },
    };
    const cleanedUp: UpsellSettingsConfig = {
      ...up,
      offerPackId: up.offerPackId === "ORVA_UPSELL_ADDON" ? DEFAULT_UPSELL_SETTINGS.offerPackId : up.offerPackId,
      offerProductName:
        up.offerPackId === "ORVA_UPSELL_ADDON" ? DEFAULT_UPSELL_SETTINGS.offerProductName : up.offerProductName,
      offerImageUrl: up.offerImageUrl.includes("orva-logo") ? DEFAULT_UPSELL_SETTINGS.offerImageUrl : up.offerImageUrl,
    };
    setWa(cleanedWa);
    setUp(cleanedUp);
    setWaTestResult(null);
    await onSave({ whatsapp: cleanedWa, upsell: cleanedUp });
  };

  const handleOpenWaMeTest = () => {
    const sampleMessage = renderWhatsAppTemplate(wa.templates.confirm, {
      customerName: "أمين بن علي",
      orderId: "SPDZ-TEST",
      productName: "عرض النخبة 5 في 1",
      totalDzd: 20850,
      wilayaName: "الجزائر العاصمة",
    });
    const url = buildSupportWhatsAppMeUrl(normalizedSupportPhone, sampleMessage);
    window.open(url, "_blank", "noopener,noreferrer");
    setWaTestResult({
      type: "success",
      message: `تم فتح رابط wa.me التجريبي للرقم ${normalizedSupportPhone} بالقالب المحدّث.`,
    });
  };

  const handleTestCloudApi = async () => {
    setCloudTesting(true);
    setWaTestResult(null);
    try {
      const res = await fetch("/api/orders/whatsapp", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          test: true,
          channel: "cloud_api",
          templateKey: "confirm",
          testPhone: normalizedSupportPhone,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        providerMessageId?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.success) {
        setWaTestResult({
          type: "error",
          message: data?.error ?? "تعذر الإرسال عبر WhatsApp Cloud API.",
        });
        return;
      }
      setWaTestResult({
        type: "success",
        message: `تم إرسال رسالة تجريبية عبر WhatsApp Cloud API بنجاح (${data.providerMessageId ?? "OK"}).`,
      });
    } catch {
      setWaTestResult({ type: "error", message: "تعذر الاتصال بنقطة فحص WhatsApp Cloud API." });
    } finally {
      setCloudTesting(false);
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* 1. Dual WhatsApp Suite */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 font-bold text-base">
                <MessageCircle className="size-4 text-emerald-600" aria-hidden="true" />
                <span>أتمتة وقوالب واتساب المزدوجة (wa.me + Cloud API)</span>
              </CardTitle>
              <CardDescription className="text-xs">
                روابط wa.me المجانية متاحة فوراً دائماً؛ ويمكن ربط Meta WhatsApp Cloud API للإرسال الآلي من الخادم.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={
                  wa.enabled
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "text-muted-foreground"
                }
              >
                {wa.enabled ? "wa.me مفعّل" : "معطّل"}
              </Badge>
              <Badge
                variant="outline"
                className={
                  cloudReady
                    ? "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                    : "text-muted-foreground"
                }
              >
                {cloudReady ? "Cloud API جاهز" : "Cloud غير مربوط"}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-center justify-between rounded-xl border bg-muted/20 px-3 py-2.5">
              <span className="font-semibold">تفعيل أزرار واتساب بلوحة الطلبات</span>
              <Switch checked={wa.enabled} onCheckedChange={(c) => setWa((p) => ({ ...p, enabled: Boolean(c) }))} />
            </div>

            <div className="flex items-center justify-between rounded-xl border bg-muted/20 px-3 py-2.5">
              <span className="font-semibold">تفعيل WhatsApp Cloud API</span>
              <Switch
                checked={wa.cloudApiEnabled}
                onCheckedChange={(c) => setWa((p) => ({ ...p, cloudApiEnabled: Boolean(c) }))}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border bg-muted/20 px-3 py-2.5">
              <span className="font-semibold">إرسال ترحيب آلي عند الطلب</span>
              <Switch
                checked={wa.autoSendOnOrderCreate}
                onCheckedChange={(c) => setWa((p) => ({ ...p, autoSendOnOrderCreate: Boolean(c) }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="wa-biz-phone">رقم واتساب خدمة العملاء</Label>
              <Input
                id="wa-biz-phone"
                dir="ltr"
                value={wa.businessPhoneNumber}
                onChange={(e) => setWa((p) => ({ ...p, businessPhoneNumber: e.target.value }))}
                placeholder="213784443486"
                className="h-8 font-mono text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="wa-phone-id">WhatsApp Cloud Phone Number ID</Label>
              <Input
                id="wa-phone-id"
                dir="ltr"
                value={wa.cloudPhoneNumberId}
                onChange={(e) => setWa((p) => ({ ...p, cloudPhoneNumberId: e.target.value }))}
                placeholder="اختياري — من لوحة Meta WhatsApp"
                className="h-8 font-mono text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="wa-cloud-token">
                رمز Cloud Access Token{" "}
                {wa.hasCloudAccessToken && wa.cloudAccessTokenMask ? `(${wa.cloudAccessTokenMask})` : ""}
              </Label>
              <div className="flex items-center gap-1.5">
                <Input
                  id="wa-cloud-token"
                  type="password"
                  dir="ltr"
                  value={wa.cloudAccessToken ?? ""}
                  onChange={(e) => setWa((p) => ({ ...p, cloudAccessToken: e.target.value }))}
                  placeholder={wa.hasCloudAccessToken ? "اتركه فارغاً للإبقاء على الرمز الحالي" : "EAAG..."}
                  className="h-8 flex-1 font-mono text-xs"
                />
                {wa.hasCloudAccessToken && (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    title="مسح رمز WhatsApp Cloud"
                    onClick={() => void onClearCloudToken()}
                    className="text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t pt-4 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="wa-tpl-confirm">قالب رسالة تأكيد الطلب (confirm)</Label>
              <Textarea
                id="wa-tpl-confirm"
                rows={3}
                value={wa.templates.confirm}
                onChange={(e) => updateTemplate("confirm", e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wa-tpl-followup">قالب المتابعة عند عدم الرد (followup)</Label>
              <Textarea
                id="wa-tpl-followup"
                rows={3}
                value={wa.templates.followup}
                onChange={(e) => updateTemplate("followup", e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wa-tpl-tracking">قالب مشاركة التتبع والشحن (tracking)</Label>
              <Textarea
                id="wa-tpl-tracking"
                rows={3}
                value={wa.templates.tracking}
                onChange={(e) => updateTemplate("tracking", e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wa-tpl-abandoned">قالب استرجاع السلات المتروكة (abandoned)</Label>
              <Textarea
                id="wa-tpl-abandoned"
                rows={3}
                value={wa.templates.abandoned}
                onChange={(e) => updateTemplate("abandoned", e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div className="text-[11px] text-muted-foreground">
              المتغيرات المدعومة: <code className="font-mono">{"{customerName}"}</code>،{" "}
              <code className="font-mono">{"{orderId}"}</code>، <code className="font-mono">{"{productName}"}</code>،{" "}
              <code className="font-mono">{"{totalDzd}"}</code>، <code className="font-mono">{"{wilayaName}"}</code>،{" "}
              <code className="font-mono">{"{trackingCode}"}</code>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasLegacyOrvaBranding && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void handleApplySpearBranding()}
                  className="gap-1.5 border-amber-500/40 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>ترقية النصوص والبيانات إلى SPEAR DZ وحفظها</span>
                </Button>
              )}
              <Button type="button" size="sm" variant="outline" onClick={handleOpenWaMeTest} className="gap-1.5">
                <ExternalLink className="size-3.5 text-emerald-600" aria-hidden="true" />
                <span>تجربة رابط wa.me الآن</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={cloudTesting || !cloudReady}
                onClick={() => void handleTestCloudApi()}
                className="gap-1.5"
              >
                {cloudTesting ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-3.5 text-blue-600" aria-hidden="true" />
                )}
                <span>اختبار Cloud API</span>
              </Button>
            </div>
          </div>

          {waTestResult && (
            <Alert variant={waTestResult.type === "error" ? "destructive" : "default"}>
              <AlertDescription className="text-xs">{waTestResult.message}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* 2. 1-Click Post-Purchase Upsell */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 font-bold text-base">
                <Sparkles className="size-4 text-amber-500" aria-hidden="true" />
                <span>العرض الإضافي بعد الشراء بضغطة واحدة (1-Click Upsell)</span>
              </CardTitle>
              <CardDescription className="text-xs">
                يظهر للعميل مباشرة على صفحة تأكيد الطلب (بتوقيع HMAC آمن) لإضافة منتج مكمل لنفس الطرد دون إعادة ملء
                النموذج.
              </CardDescription>
            </div>
            <Switch checked={up.enabled} onCheckedChange={(c) => setUp((p) => ({ ...p, enabled: Boolean(c) }))} />
          </div>
        </CardHeader>

        <CardContent className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="upsell-headline">العنوان التحفيزي للعرض</Label>
              <Input
                id="upsell-headline"
                value={up.headlineAr}
                onChange={(e) => setUp((p) => ({ ...p, headlineAr: e.target.value }))}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="upsell-product-name">اسم المنتج الإضافي</Label>
              <Input
                id="upsell-product-name"
                value={up.offerProductName}
                onChange={(e) => setUp((p) => ({ ...p, offerProductName: e.target.value }))}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="upsell-sub">الوصف المختصر</Label>
              <Input
                id="upsell-sub"
                value={up.subheadlineAr}
                onChange={(e) => setUp((p) => ({ ...p, subheadlineAr: e.target.value }))}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="upsell-pack-id">رمز العرض (SKU / Pack ID)</Label>
              <Input
                id="upsell-pack-id"
                dir="ltr"
                value={up.offerPackId}
                onChange={(e) => setUp((p) => ({ ...p, offerPackId: e.target.value }))}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="upsell-price">سعر الإضافة الحصري (د.ج)</Label>
              <Input
                id="upsell-price"
                type="number"
                min={100}
                value={up.offerPriceDzd}
                onChange={(e) => setUp((p) => ({ ...p, offerPriceDzd: Math.max(100, Number(e.target.value) || 0) }))}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="upsell-orig">السعر الأصلي قبل التخفيض (د.ج)</Label>
              <Input
                id="upsell-orig"
                type="number"
                min={100}
                value={up.offerOriginalPriceDzd}
                onChange={(e) =>
                  setUp((p) => ({ ...p, offerOriginalPriceDzd: Math.max(100, Number(e.target.value) || 0) }))
                }
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="upsell-image">صورة العرض</Label>
              <Input
                id="upsell-image"
                dir="ltr"
                value={up.offerImageUrl}
                onChange={(e) => setUp((p) => ({ ...p, offerImageUrl: e.target.value }))}
                className="h-8 font-mono text-xs"
              />
            </div>
          </div>

          {feedback && (
            <Alert variant={feedback.type === "error" ? "destructive" : "default"}>
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <AlertDescription className="text-xs font-medium">{feedback.message}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              disabled={saving}
              onClick={() =>
                void onSave({
                  whatsapp: {
                    ...wa,
                    businessPhoneNumber:
                      normalizeAlgerianPhoneForWhatsApp(wa.businessPhoneNumber) ??
                      (wa.businessPhoneNumber || DEFAULT_WHATSAPP_SETTINGS.businessPhoneNumber),
                  },
                  upsell: up,
                })
              }
              className="gap-1.5"
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              <span>حفظ إعدادات واتساب و Upsell</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
