"use client";

import * as React from "react";

import { useSearchParams } from "next/navigation";

import {
  AlertCircle,
  Bell,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Key,
  Loader2,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Zap,
} from "lucide-react";

import { confirmAction } from "@/components/confirm-action-host";
import { MediaPickerDialog } from "@/components/media/media-picker-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileDropzone } from "@/components/uploads/file-dropzone";
import { DEFAULT_IMAGE_STUDIO_CONFIG, type ImageStudioProviderConfig } from "@/lib/ai/image-studio-config";
import { DEFAULT_UPSELL_SETTINGS, type UpsellSettingsConfig } from "@/lib/conversion/upsell-config";
import { DEFAULT_WHATSAPP_SETTINGS, type WhatsAppSettingsConfig } from "@/lib/conversion/whatsapp-config";
import { type AppsExtensionsConfig, DEFAULT_APPS_EXTENSIONS_CONFIG } from "@/lib/integrations/apps-extensions";
import { prepareImageForUpload } from "@/lib/media/client-image-compress";
import { getAppRepositoryMode, orvaFetch } from "@/lib/orva-api";
import type { IntegrationStatus } from "@/lib/settings/integrations-registry";
import {
  DEFAULT_SPREE_THEME_CONFIG,
  type StorefrontSpreeThemeConfig,
  type StoreThemeTemplateId,
} from "@/lib/settings/storefront-theme";

import { AppsExtensionsHub } from "./_components/apps-extensions-hub";
import { ImageStudioProviderCard } from "./_components/image-studio-provider-card";
import {
  type MetaActionFeedback,
  type MetaInspectorDiagnostics,
  type MetaOutboxRow,
  MetaSettingsSection,
  type MetaTestDiagnostic,
} from "./_components/meta-settings-section";
import { MultiCourierManagerCard } from "./_components/multi-courier-manager-card";
import { ThemeFormCustomizerCard } from "./_components/theme-form-customizer-card";
import { WhatsAppUpsellSettingsCard } from "./_components/whatsapp-upsell-settings-card";
import { TikTokLeadsIntegrationCard } from "./tiktok-leads-integration-card";
import {
  deriveTikTokConnectionUiState,
  TIKTOK_API_ENDPOINTS,
  type TikTokConnectionBadgeSummary,
} from "./tiktok-leads-types";

interface PublicSettingsPayload {
  redex?: {
    enabled: boolean;
    baseUrl: string;
    isConfigured: boolean;
    tokenSource: string;
    updatedAt: string | null;
    status: string;
  };
  ecotrack?: {
    enabled: boolean;
    baseUrl: string;
    isConfigured: boolean;
    tokenSource: string;
    updatedAt: string | null;
    status: string;
  };
  telegram?: {
    enabled: boolean;
    chatId: string;
    hasBotToken?: boolean;
    botTokenMask?: string;
    isConfigured: boolean;
    tokenSource: string;
    updatedAt: string | null;
    status: string;
    templates?: Record<string, unknown>;
  };
  metaPixel?: {
    enabled: boolean;
    pixelId: string;
    isConfigured: boolean;
    hasCapiToken: boolean;
    capiTokenMask?: string;
    metaAppId?: string;
    hasMetaAppSecret?: boolean;
    metaAppSecretMask?: string;
    metaAdAccountId?: string;
    hasMetaAdsToken?: boolean;
    metaAdsTokenMask?: string;
    connectedAdsAccountName?: string;
    adsConnectedVia?: "manual" | "meta_oauth" | "";
    apiVersion?: string;
    usdToDzdRate?: number;
    testEventCode?: string;
    capiEnabled?: boolean;
    orderDeliveredEnabled?: boolean;
    tokenSource: string;
    scope: string;
    pages: string[];
    updatedAt: string | null;
    status: string;
  };
  tiktokPixel?: {
    enabled: boolean;
    pixelId: string;
    hasEventsApiToken?: boolean;
    eventsApiTokenMask?: string;
    isConfigured: boolean;
    scope: "all" | "selected" | string;
    pages: string[];
    updatedAt: string | null;
    status: string;
  };
  store?: {
    logoUrl?: string;
    brandName?: string;
    language?: "ar" | "fr" | "en";
    languageMode?: "fixed" | "device";
    themeTemplate?: StoreThemeTemplateId;
    spreeTheme?: StorefrontSpreeThemeConfig;
    updatedAt?: string | null;
  };
  media?: {
    maxUploadSizeMb: number;
    webpCompressionEnabled: boolean;
    webpQuality: number;
  };
  geminiAi?: {
    enabled: boolean;
    name: string;
    projectName: string;
    projectNumber: string;
    model: string;
    apiKey?: string;
    hasApiKey?: boolean;
    apiKeyMask?: string;
    isConfigured: boolean;
    tokenSource: string;
    updatedAt: string | null;
    status: string;
  };
  whatsapp?: WhatsAppSettingsConfig;
  upsell?: UpsellSettingsConfig;
  appsExtensions?: AppsExtensionsConfig;
  imageStudio?: ImageStudioProviderConfig;
}

type ActionFeedback = MetaActionFeedback;

function StatusBadge({ status, label }: { status: IntegrationStatus | string; label: string }) {
  switch (status) {
    case "connected":
    case "operational":
    case "authenticated":
      return (
        <Badge className="min-w-0 max-w-full shrink gap-1 whitespace-normal bg-emerald-600 text-center font-bold text-[11px] text-white leading-tight hover:bg-emerald-700 [&_svg]:shrink-0">
          <CheckCircle2 className="size-3" />
          {label}
        </Badge>
      );
    case "configured":
    case "reachable":
      return (
        <Badge
          variant="outline"
          className="min-w-0 max-w-full shrink gap-1 whitespace-normal border-blue-400 bg-blue-50 text-center font-bold text-[11px] text-blue-700 leading-tight dark:bg-blue-950/40 dark:text-blue-300 [&_svg]:shrink-0"
        >
          <ShieldCheck className="size-3" />
          {label}
        </Badge>
      );
    case "demo_only":
      return (
        <Badge
          variant="outline"
          className="max-w-full gap-1 whitespace-normal border-amber-400 bg-amber-50 text-center font-bold text-[11px] text-amber-700 leading-tight dark:bg-amber-950/40 dark:text-amber-300"
        >
          <Sparkles className="size-3" />
          {label}
        </Badge>
      );
    case "not_connected":
    case "not_configured":
      return (
        <Badge
          variant="outline"
          className="max-w-full whitespace-normal border-slate-300 bg-slate-50 text-center font-bold text-[11px] text-slate-600 leading-tight dark:bg-slate-900 dark:text-slate-400"
        >
          {label}
        </Badge>
      );
    default:
      return (
        <Badge
          variant="destructive"
          className="max-w-full whitespace-normal text-center font-bold text-[11px] leading-tight"
        >
          {label}
        </Badge>
      );
  }
}

type SettingsSectionId = "meta" | "tiktok" | "telegram" | "couriers" | "store";

function resolveSectionId(tabParam: string | null, gwParam: string | null): SettingsSectionId {
  if (tabParam === "meta" || gwParam === "analytics" || tabParam === "analytics") return "meta";
  if (tabParam === "tiktok") return "tiktok";
  if (tabParam === "telegram" || gwParam === "notifications" || tabParam === "notifications") return "telegram";
  if (tabParam === "couriers" || gwParam === "delivery" || tabParam === "delivery") return "couriers";
  if (
    tabParam === "store" ||
    tabParam === "general" ||
    tabParam === "spree" ||
    tabParam === "themes" ||
    gwParam === "gemini" ||
    tabParam === "gemini" ||
    gwParam === "apps" ||
    tabParam === "apps"
  ) {
    return "store";
  }
  return "meta";
}

export function SettingsIntegrations() {
  const searchParams = useSearchParams();
  const requestedTab = searchParams?.get("tab") ?? null;
  const requestedGw = searchParams?.get("gw") ?? null;
  const [activeSection, setActiveSection] = React.useState<SettingsSectionId>(() =>
    resolveSectionId(requestedTab, requestedGw),
  );
  const [tiktokStatusSummary, setTiktokStatusSummary] = React.useState<TikTokConnectionBadgeSummary>({
    state: "not_connected",
    badgeStatus: "not_connected",
    labelAr: "غير متصل",
    descriptionAr: "",
    requiresReconnect: false,
  });
  const _repoMode = typeof window !== "undefined" ? getAppRepositoryMode() : "mock";

  React.useEffect(() => {
    setActiveSection(resolveSectionId(requestedTab, requestedGw));
  }, [requestedTab, requestedGw]);

  // Dynamic Settings State loaded from server
  const [loading, setLoading] = React.useState<boolean>(false);
  const [serverSettings, setServerSettings] = React.useState<PublicSettingsPayload | null>(null);

  // RedEx Form State (Sole active shipping configuration)
  const [redexEnabled, setRedexEnabled] = React.useState<boolean>(true);
  const [redexBaseUrl, setRedexBaseUrl] = React.useState<string>("https://redex.ecotrack.dz");
  const [redexToken, setRedexToken] = React.useState<string>("");
  const [_redexSaving, setRedexSaving] = React.useState<boolean>(false);
  const [_redexTesting, setRedexTesting] = React.useState<boolean>(false);
  const [_redexFeedback, setRedexFeedback] = React.useState<ActionFeedback | null>(null);

  // Telegram Form State (SPEAR DZ Telegram Bot Order Alerts)
  const [tgEnabled, setTgEnabled] = React.useState<boolean>(true);
  const [tgChatId, setTgChatId] = React.useState<string>("");
  const [tgBotToken, setTgBotToken] = React.useState<string>("");
  const [showTgToken, setShowTgToken] = React.useState<boolean>(false);
  const [tgSaving, setTgSaving] = React.useState<boolean>(false);
  const [tgTesting, setTgTesting] = React.useState<boolean>(false);
  const [tgSendingTestAlert, setTgSendingTestAlert] = React.useState<boolean>(false);
  const [tgAlertPreview, setTgAlertPreview] = React.useState<string | null>(null);
  const [tgVerifiedReadyToSave, setTgVerifiedReadyToSave] = React.useState<boolean>(false);
  const [tgFeedback, setTgFeedback] = React.useState<ActionFeedback | null>(null);

  // Meta Pixel & Conversions API Form State
  const STOREFRONT_PAGE_OPTIONS: { path: string; label: string }[] = [
    { path: "/", label: "الصفحة الرئيسية (/)" },
    { path: "/pack1", label: "عرض النخبة 5 في 1 (/pack1)" },
    { path: "/pack2", label: "عرض الصوت والطاقة 4 في 1 (/pack2)" },
    { path: "/pack3", label: "سبيكر + مايك BS-232A (/pack3)" },
    { path: "/checkout/confirmation", label: "تأكيد الطلب (/checkout/confirmation)" },
  ];
  const [metaEnabled, setMetaEnabled] = React.useState<boolean>(true);
  const [metaCapiEnabled, setMetaCapiEnabled] = React.useState<boolean>(true);
  const [metaOrderDeliveredEnabled, setMetaOrderDeliveredEnabled] = React.useState<boolean>(true);
  const [metaPixelId, setMetaPixelId] = React.useState<string>("");
  const [metaCapiToken, setMetaCapiToken] = React.useState<string>("");
  const [metaAppId, setMetaAppId] = React.useState<string>("");
  const [metaAppSecret, setMetaAppSecret] = React.useState<string>("");
  const [metaAdAccountId, setMetaAdAccountId] = React.useState<string>("");
  const [metaAdsToken, setMetaAdsToken] = React.useState<string>("");
  const [adsOAuthBusy, setAdsOAuthBusy] = React.useState<boolean>(false);
  const [metaTestEventCode, setMetaTestEventCode] = React.useState<string>("");
  const [metaUsdToDzdRate, setMetaUsdToDzdRate] = React.useState<string>("245");
  const [showMetaToken, setShowMetaToken] = React.useState<boolean>(false);
  const [metaScope, setMetaScope] = React.useState<"all" | "selected">("all");
  const [metaPages, setMetaPages] = React.useState<string[]>(STOREFRONT_PAGE_OPTIONS.map((p) => p.path));
  const [metaSaving, setMetaSaving] = React.useState<boolean>(false);
  const [metaTesting, setMetaTesting] = React.useState<boolean>(false);
  const [metaVerifiedReadyToSave, setMetaVerifiedReadyToSave] = React.useState<boolean>(false);
  const [metaFeedback, setMetaFeedback] = React.useState<ActionFeedback | null>(null);
  const [metaTestDiagnostic, setMetaTestDiagnostic] = React.useState<MetaTestDiagnostic | null>(null);
  const [metaOutboxEvents, setMetaOutboxEvents] = React.useState<MetaOutboxRow[]>([]);
  const [metaInspectorDiag, setMetaInspectorDiag] = React.useState<MetaInspectorDiagnostics | null>(null);
  const [metaOutboxLoading, setMetaOutboxLoading] = React.useState<boolean>(false);
  const [metaOutboxBusyId, setMetaOutboxBusyId] = React.useState<string | null>(null);
  const [metaOutboxFeedback, setMetaOutboxFeedback] = React.useState<ActionFeedback | null>(null);

  // TikTok Pixel State
  const [ttPixelEnabled, setTtPixelEnabled] = React.useState<boolean>(true);
  const [ttPixelId, setTtPixelId] = React.useState<string>("DC4QJAJC77U6QF2N05JG");
  const [ttEventsApiToken, setTtEventsApiToken] = React.useState<string>("");
  const [ttPixelScope, setTtPixelScope] = React.useState<"all" | "selected">("all");
  const [ttPixelPages, setTtPixelPages] = React.useState<string[]>(STOREFRONT_PAGE_OPTIONS.map((p) => p.path));
  const [ttPixelSaving, setTtPixelSaving] = React.useState<boolean>(false);
  const [ttPixelTesting, setTtPixelTesting] = React.useState<boolean>(false);
  const [ttPixelFeedback, setTtPixelFeedback] = React.useState<ActionFeedback | null>(null);

  // Store Logo State
  const [storeLogoUrl, setStoreLogoUrl] = React.useState<string>("/favicon.png");
  const [brandName, setBrandName] = React.useState("SPEAR DZ");
  const [storeLanguage, setStoreLanguage] = React.useState<"ar" | "fr" | "en">("ar");
  const [languageMode, setLanguageMode] = React.useState<"fixed" | "device">("fixed");
  const [storeLogoSaving, setStoreLogoSaving] = React.useState<boolean>(false);
  const [logoUploading, setLogoUploading] = React.useState(false);
  const [logoFeedback, setLogoFeedback] = React.useState<ActionFeedback | null>(null);
  const [logoPickerOpen, setLogoPickerOpen] = React.useState<boolean>(false);

  // Storefront Theme Customizer State
  const [themeTemplate, setThemeTemplate] = React.useState<StoreThemeTemplateId>("spear_cupertino");
  const [spreeTheme, setSpreeTheme] = React.useState<StorefrontSpreeThemeConfig>(DEFAULT_SPREE_THEME_CONFIG);
  const [themeSaving, setThemeSaving] = React.useState<boolean>(false);
  const [themeFeedback, setThemeFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(null);

  // WhatsApp Dual Suite & 1-Click Upsell State
  const [whatsappConfig, setWhatsappConfig] = React.useState<WhatsAppSettingsConfig>(DEFAULT_WHATSAPP_SETTINGS);
  const [upsellConfig, setUpsellConfig] = React.useState<UpsellSettingsConfig>(DEFAULT_UPSELL_SETTINGS);
  const [waUpsellSaving, setWaUpsellSaving] = React.useState<boolean>(false);
  const [waUpsellFeedback, setWaUpsellFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(
    null,
  );

  // Unified Apps & Extensions Hub State
  const [appsConfig, setAppsConfig] = React.useState<AppsExtensionsConfig>(DEFAULT_APPS_EXTENSIONS_CONFIG);
  const [appsSaving, setAppsSaving] = React.useState<boolean>(false);
  const [appsWebhookTesting, setAppsWebhookTesting] = React.useState<boolean>(false);
  const [appsFeedback, setAppsFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(null);

  // Multi-Provider AI Image Studio State
  const [imageStudioConfig, setImageStudioConfig] =
    React.useState<ImageStudioProviderConfig>(DEFAULT_IMAGE_STUDIO_CONFIG);
  const [imageStudioSaving, setImageStudioSaving] = React.useState<boolean>(false);
  const [imageStudioFeedback, setImageStudioFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // SPEAR DZ Agent AI (Google Gemini) State
  const [geminiEnabled, setGeminiEnabled] = React.useState<boolean>(true);
  const [geminiName, setGeminiName] = React.useState<string>("SPEAR DZ Agent AI");
  const [geminiProjectName, setGeminiProjectName] = React.useState<string>("projects/347934146406");
  const [geminiProjectNumber, setGeminiProjectNumber] = React.useState<string>("347934146406");
  const [geminiModel, setGeminiModel] = React.useState<string>("auto");
  const [geminiResolvedModel, setGeminiResolvedModel] = React.useState<string | null>(null);
  const [geminiApiKey, setGeminiApiKey] = React.useState<string>("");
  const [showGeminiKey, setShowGeminiKey] = React.useState<boolean>(false);
  const [geminiSaving, setGeminiSaving] = React.useState<boolean>(false);
  const [geminiTesting, setGeminiTesting] = React.useState<boolean>(false);
  const [geminiFeedback, setGeminiFeedback] = React.useState<ActionFeedback | null>(null);
  const [geminiTestReport, setGeminiTestReport] = React.useState<string | null>(null);
  const [geminiTestSnapshot, setGeminiTestSnapshot] = React.useState<{
    totalOrders: number;
    statusCounts: {
      pending: number;
      confirmed: number;
      shipped: number;
      delivered: number;
      returned: number;
      cancelled: number;
    };
    deliveredRevenueDzd: number;
    totalPipelineDzd: number;
    redexTrackedCount: number;
    latencyMs?: number;
  } | null>(null);
  const [copiedReport, setCopiedReport] = React.useState<boolean>(false);

  const applyServerSettings = React.useCallback((settings: PublicSettingsPayload) => {
    setServerSettings(settings);
    if (settings.redex) {
      setRedexEnabled(Boolean(settings.redex.enabled));
      setRedexBaseUrl(settings.redex.baseUrl || "https://redex.ecotrack.dz");
    }
    if (settings.telegram) {
      setTgEnabled(Boolean(settings.telegram.enabled));
      setTgChatId(settings.telegram.chatId || "");
    }
    if (settings.metaPixel) {
      setMetaEnabled(Boolean(settings.metaPixel.enabled));
      setMetaCapiEnabled(settings.metaPixel.capiEnabled !== false);
      setMetaOrderDeliveredEnabled(settings.metaPixel.orderDeliveredEnabled !== false);
      setMetaPixelId(settings.metaPixel.pixelId || "");
      setMetaAppId(settings.metaPixel.metaAppId ?? "");
      setMetaAdAccountId(settings.metaPixel.metaAdAccountId ?? "");
      setMetaTestEventCode(settings.metaPixel.testEventCode ?? "");
      setMetaUsdToDzdRate(
        String(
          settings.metaPixel.usdToDzdRate && settings.metaPixel.usdToDzdRate > 0
            ? settings.metaPixel.usdToDzdRate
            : 245,
        ),
      );
      setMetaScope(settings.metaPixel.scope === "selected" ? "selected" : "all");
      if (Array.isArray(settings.metaPixel.pages) && settings.metaPixel.pages.length) {
        setMetaPages(settings.metaPixel.pages);
      }
    }
    if (settings.tiktokPixel) {
      setTtPixelEnabled(settings.tiktokPixel.enabled !== false);
      setTtPixelId(settings.tiktokPixel.pixelId || "");
      setTtPixelScope(settings.tiktokPixel.scope === "selected" ? "selected" : "all");
      if (Array.isArray(settings.tiktokPixel.pages) && settings.tiktokPixel.pages.length) {
        setTtPixelPages(settings.tiktokPixel.pages);
      }
    }
    if (settings.store?.logoUrl) {
      setStoreLogoUrl(settings.store.logoUrl);
    }
    if (settings.store?.brandName) setBrandName(settings.store.brandName);
    if (settings.store?.language) setStoreLanguage(settings.store.language);
    if (settings.store?.languageMode) setLanguageMode(settings.store.languageMode);
    if (settings.store?.themeTemplate) setThemeTemplate(settings.store.themeTemplate);
    if (settings.store?.spreeTheme) setSpreeTheme(settings.store.spreeTheme);
    if (settings.whatsapp) setWhatsappConfig(settings.whatsapp);
    if (settings.upsell) setUpsellConfig(settings.upsell);
    if (settings.appsExtensions) setAppsConfig(settings.appsExtensions);
    if (settings.imageStudio) setImageStudioConfig(settings.imageStudio);
    if (settings.geminiAi) {
      setGeminiEnabled(Boolean(settings.geminiAi.enabled));
      setGeminiName(settings.geminiAi.name || "SPEAR DZ Agent AI");
      setGeminiProjectName(settings.geminiAi.projectName || "projects/347934146406");
      setGeminiProjectNumber(settings.geminiAi.projectNumber || "347934146406");
      setGeminiModel(settings.geminiAi.model || "auto");
    }
  }, []);

  // Fetch settings from authenticated admin endpoint
  const fetchSettings = React.useCallback(async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };

      const res = await orvaFetch("/api/admin-settings/", {
        method: "GET",
        headers,
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.success && data.settings) {
          applyServerSettings(data.settings as PublicSettingsPayload);
          return;
        }
      }
    } catch {
      // Let admin session gate handle unauthenticated/offline states
    } finally {
      setLoading(false);
    }
  }, [applyServerSettings]);

  React.useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  React.useEffect(() => {
    const reloadAfterSystemSync = () => {
      void fetchSettings();
    };
    window.addEventListener("orva:settings-sync", reloadAfterSystemSync);
    return () => window.removeEventListener("orva:settings-sync", reloadAfterSystemSync);
  }, [fetchSettings]);

  const metaOAuthParam = searchParams?.get("meta_oauth") ?? null;
  const metaOAuthReason = searchParams?.get("meta_oauth_reason") ?? null;

  React.useEffect(() => {
    if (!metaOAuthParam) return;
    if (metaOAuthParam === "whatsapp_connected") {
      setWaUpsellFeedback({
        type: "success",
        message: metaOAuthReason
          ? `تم ربط حساب Meta بنجاح (${metaOAuthReason}). يمكنك إكمال الإعداد من الحقول أدناه.`
          : "تم ربط حساب WhatsApp Business عبر Meta بنجاح وتفعيل Cloud API.",
      });
      void fetchSettings();
    } else if (metaOAuthParam === "ads_connected") {
      setMetaFeedback({
        type: "success",
        message: "تم ربط حساب إعلانات Meta بنجاح وتحديث بيانات المصادقة.",
      });
      void fetchSettings();
    } else if (metaOAuthParam === "error") {
      const reasonMessages: Record<string, string> = {
        invalid_app_secret:
          "رفضت Meta المفتاح السري للتطبيق (META_APP_SECRET لا يطابق App ID #1192130623273217). انسخ App Secret الصحيح من App settings → Basic ثم احفظه.",
        redirect_uri_mismatch:
          "رابط العودة (Redirect URI) غير مطابق لما هو محفوظ في Facebook Login for Business → Settings.",
        authorization_code_expired: "انتهت صلاحية رمز التفويض المؤقت من Meta. اضغط «ربط» من جديد.",
        save_settings_failed: "نجحت المصادقة مع Meta لكن تعذر حفظ النتيجة في قاعدة البيانات.",
        meta_network_timeout: "انتهت مهلة الاتصال بخادم Meta. أعد المحاولة الآن.",
        oauth_denied: "تم إلغاء طلب الصلاحيات من نافذة فيسبوك.",
      };
      const reasonKey = metaOAuthReason ?? "";
      const detail = reasonMessages[reasonKey] ?? `تعذر إكمال ربط Meta OAuth (${reasonKey || "unknown_error"}).`;
      if (requestedTab === "telegram") {
        setWaUpsellFeedback({ type: "error", message: detail });
      } else {
        setMetaFeedback({ type: "error", message: detail });
      }
    }
  }, [metaOAuthParam, metaOAuthReason, requestedTab, fetchSettings]);

  // Fetch local TikTok Ads connection summary for the Quick-Jump Strip (zero external TikTok API calls)
  React.useEffect(() => {
    let cancelled = false;
    const loadTikTokQuickStatus = async () => {
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        };
        const res = await orvaFetch(TIKTOK_API_ENDPOINTS.connect, {
          method: "GET",
          headers,
        });
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (!cancelled && data?.success) {
          setTiktokStatusSummary(deriveTikTokConnectionUiState(data.readiness ?? null, data.connection ?? null));
        }
      } catch {
        // Keep honest default status without throwing
      }
    };
    void loadTikTokQuickStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  // Generic API caller (requires authenticated admin session)
  const callSettingsApi = async (body: Record<string, unknown>) => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
    };

    const res = await orvaFetch("/api/admin-settings/", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const errMsg = data?.message || data?.error || `Request failed with HTTP ${res.status}`;
      throw new Error(errMsg);
    }
    return data;
  };

  const handleSaveThemeConfig = async (next: {
    themeTemplate: StoreThemeTemplateId;
    spreeTheme: StorefrontSpreeThemeConfig;
  }) => {
    setThemeSaving(true);
    setThemeFeedback(null);
    try {
      await callSettingsApi({ action: "save", store: next });
      setThemeFeedback({ type: "success", message: "تم حفظ قالب المتجر بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      setThemeFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "تعذر حفظ إعدادات القالب.",
      });
    } finally {
      setThemeSaving(false);
    }
  };

  const handleSaveWaUpsell = async (next: { whatsapp: WhatsAppSettingsConfig; upsell: UpsellSettingsConfig }) => {
    setWaUpsellSaving(true);
    setWaUpsellFeedback(null);
    try {
      await callSettingsApi({ action: "save", whatsapp: next.whatsapp, upsell: next.upsell });
      setWhatsappConfig(next.whatsapp);
      setUpsellConfig(next.upsell);
      setWaUpsellFeedback({
        type: "success",
        message: "تم حفظ إعدادات واتساب وقوالب الرسائل وعرض ما بعد الشراء بنجاح.",
      });
      await fetchSettings();
    } catch (err: unknown) {
      setWaUpsellFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "فشل حفظ إعدادات واتساب و Upsell.",
      });
    } finally {
      setWaUpsellSaving(false);
    }
  };

  const handleSaveAppsExtensions = async (next: AppsExtensionsConfig) => {
    setAppsSaving(true);
    setAppsFeedback(null);
    try {
      await callSettingsApi({ action: "save", appsExtensions: next });
      setAppsConfig(next);
      setAppsFeedback({ type: "success", message: "تم حفظ إعدادات التطبيقات والإضافات والحماية بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      setAppsFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "فشل حفظ إعدادات التطبيقات.",
      });
    } finally {
      setAppsSaving(false);
    }
  };

  const handleSaveImageStudioConfig = async (next: ImageStudioProviderConfig) => {
    setImageStudioSaving(true);
    setImageStudioFeedback(null);
    try {
      await callSettingsApi({ action: "save", imageStudio: next });
      setImageStudioFeedback({
        type: "success",
        message: "تم حفظ إعدادات مزوّدي صور الاستوديو بنجاح وتشفير المفاتيح.",
      });
      await fetchSettings();
    } catch (err: unknown) {
      setImageStudioFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "فشل حفظ إعدادات مزوّدي الصور.",
      });
    } finally {
      setImageStudioSaving(false);
    }
  };

  const handleClearImageStudioSecret = async (field: "cloudflareApiToken" | "openaiCompatibleApiKey") => {
    setImageStudioSaving(true);
    setImageStudioFeedback(null);
    try {
      await callSettingsApi({ action: "delete", integration: "imageStudio", field });
      setImageStudioFeedback({ type: "success", message: "تم مسح مفتاح مزوّد الصور بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      setImageStudioFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "تعذر مسح مفتاح مزوّد الصور.",
      });
    } finally {
      setImageStudioSaving(false);
    }
  };

  const handleTestAppsWebhook = async (url: string) => {
    setAppsWebhookTesting(true);
    setAppsFeedback(null);
    try {
      const res = await callSettingsApi({ action: "test", integration: "appsWebhook", url });
      const msg = res.testResult?.message ?? "تم اختبار رابط الويب هوك بنجاح.";
      setAppsFeedback({ type: res.success ? "success" : "error", message: msg });
    } catch (err: unknown) {
      setAppsFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "فشل اختبار الويب هوك.",
      });
    } finally {
      setAppsWebhookTesting(false);
    }
  };

  const handleClearAppsWebhookSecret = async () => {
    setAppsSaving(true);
    setAppsFeedback(null);
    try {
      await callSettingsApi({ action: "delete", integration: "appsWebhook", field: "outgoingWebhookSecret" });
      setAppsFeedback({ type: "success", message: "تم مسح مفتاح التوقيع بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      setAppsFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "فشل مسح المفتاح.",
      });
    } finally {
      setAppsSaving(false);
    }
  };

  const handleClearWaCloudToken = async () => {
    setWaUpsellSaving(true);
    setWaUpsellFeedback(null);
    try {
      await callSettingsApi({ action: "delete", integration: "whatsapp", field: "cloudAccessToken" });
      setWaUpsellFeedback({ type: "success", message: "تم مسح رمز WhatsApp Cloud API بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      setWaUpsellFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "فشل مسح الرمز.",
      });
    } finally {
      setWaUpsellSaving(false);
    }
  };

  // ── Store Logo Handlers ───────────────────────────────────────────────────
  const handleSaveLogo = async (newUrl?: string) => {
    setStoreLogoSaving(true);
    setLogoFeedback(null);
    try {
      const urlToSave = (newUrl ?? storeLogoUrl).trim();
      await callSettingsApi({ action: "save", store: { logoUrl: urlToSave } });
      setLogoFeedback({ type: "success", message: "تم حفظ وتحديث شعار المتجر بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل حفظ الشعار.";
      setLogoFeedback({ type: "error", message: msg });
    } finally {
      setStoreLogoSaving(false);
    }
  };

  const prepareLogoFile = async (file: File) => {
    const mediaCfg = serverSettings?.media;
    const prepared = await prepareImageForUpload(file, {
      webpEnabled: mediaCfg?.webpCompressionEnabled ?? true,
      quality: mediaCfg?.webpQuality ?? 0.85,
    });
    return prepared.file;
  };

  // ── RedEx Handlers ──────────────────────────────────────────────────────────
  const _handleSaveRedex = async () => {
    setRedexSaving(true);
    setRedexFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        enabled: redexEnabled,
        baseUrl: redexBaseUrl.trim() || "https://redex.ecotrack.dz",
      };
      if (redexToken.trim()) {
        payload.apiToken = redexToken.trim();
      }

      await callSettingsApi({ action: "save", redex: payload });
      setRedexToken(""); // Clear cleartext from client memory
      setRedexFeedback({ type: "success", message: "تم حفظ إعدادات RedEx بنجاح وتشفيرها في خادم المتجر." });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر حفظ إعدادات RedEx.";
      setRedexFeedback({ type: "error", message: msg });
    } finally {
      setRedexSaving(false);
    }
  };

  const _handleTestRedex = async () => {
    setRedexTesting(true);
    setRedexFeedback(null);
    try {
      const res = await callSettingsApi({ action: "test", integration: "redex" });
      const test = res.testResult;
      const statusText =
        test.status === "operational"
          ? "نشط وجاهز للعمل (Operational)"
          : test.status === "authenticated"
            ? "تم التحقق من الحساب (Authenticated)"
            : test.status === "reachable"
              ? "الخادم متاح ولكن يحتاج رمز صالح (Reachable)"
              : "غير مهيأ (Not Configured)";

      setRedexFeedback({
        type: test.reachable ? "success" : "error",
        message: `نتيجة الفحص الآمن: ${statusText} — HTTP ${test.httpStatus || 200}. (لم يتم إرسال أي شحنة تجريبية).`,
      });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل فحص اتصال RedEx.";
      setRedexFeedback({ type: "error", message: msg });
    } finally {
      setRedexTesting(false);
    }
  };

  const _handleClearRedex = async () => {
    if (!confirm("هل أنت متأكد من رغبتك في مسح رمز RedEx API Token من الخادم نهائياً؟")) return;
    setRedexSaving(true);
    try {
      await callSettingsApi({ action: "delete", integration: "redex", field: "apiToken" });
      setRedexToken("");
      setRedexFeedback({ type: "info", message: "تم مسح رمز RedEx API Token بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر مسح الرمز.";
      setRedexFeedback({ type: "error", message: msg });
    } finally {
      setRedexSaving(false);
    }
  };

  // ── Telegram Handlers ───────────────────────────────────────────────────────
  const handleSaveTelegram = async () => {
    setTgSaving(true);
    setTgFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        enabled: tgEnabled,
        chatId: tgChatId.trim(),
      };
      if (tgBotToken.trim()) {
        payload.botToken = tgBotToken.trim();
      }

      await callSettingsApi({ action: "save", telegram: payload });
      setTgBotToken("");
      setTgVerifiedReadyToSave(false);
      setTgFeedback({
        type: "success",
        message: "تم حفظ وتثبيت إعدادات بوت تيليجرام SPEAR DZ ومعرّف القناة بنجاح.",
      });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر حفظ إعدادات تيليجرام.";
      setTgFeedback({ type: "error", message: msg });
    } finally {
      setTgSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    setTgTesting(true);
    setTgFeedback(null);
    try {
      const res = await callSettingsApi({
        action: "test",
        integration: "telegram",
        ...(tgBotToken.trim() ? { token: tgBotToken.trim() } : {}),
        ...(tgChatId.trim() ? { chatId: tgChatId.trim() } : {}),
      });
      const test = res.testResult;
      if (test.authenticated) {
        setTgVerifiedReadyToSave(true);
        setTgFeedback({
          type: "success",
          message:
            test.message ||
            `تم التحقق بنجاح من بوت SPEAR DZ @${test.botUsername || "SpearDzAlertsBot"} (${test.botName || "SPEAR DZ"}). يمكنك الآن إرسال إشعار تجريبي أو الضغط على حفظ لتثبيت المتغيرات.`,
        });
      } else {
        setTgFeedback({
          type: "error",
          message: test.message || "فشلت المصادقة مع Telegram Bot API. تأكد من صحة الرمز.",
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل فحص اتصال Telegram.";
      setTgFeedback({ type: "error", message: msg });
    } finally {
      setTgTesting(false);
    }
  };

  const handleSendTestTelegramAlert = async () => {
    setTgSendingTestAlert(true);
    setTgFeedback(null);
    try {
      const res = await orvaFetch("/api/admin-settings/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          action: "test_telegram",
          ...(tgBotToken.trim() ? { token: tgBotToken.trim() } : {}),
          chatId: tgChatId.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (typeof data?.alertPreview === "string" && data.alertPreview.trim()) {
        setTgAlertPreview(data.alertPreview);
      }
      if (!res.ok || !data?.success) {
        setTgFeedback({
          type: "error",
          message: data?.message || data?.error || `فشل إرسال الإشعار التجريبي (HTTP ${res.status}).`,
        });
        return;
      }
      setTgVerifiedReadyToSave(true);
      setTgFeedback({
        type: "success",
        message: `${data.message || "تم إرسال الإشعار التجريبي بنجاح."} — راجع المعاينة أدناه ثم اضغط «حفظ إعدادات تيليجرام بعد الفحص» لتثبيت المتغيرات.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر إرسال الإشعار التجريبي إلى تيليجرام.";
      setTgFeedback({ type: "error", message: msg });
    } finally {
      setTgSendingTestAlert(false);
    }
  };

  const handleClearTelegram = async () => {
    if (!confirm("هل أنت متأكد من رغبتك في مسح رمز Telegram Bot Token من الخادم نهائياً؟")) return;
    setTgSaving(true);
    try {
      await callSettingsApi({ action: "delete", integration: "telegram", field: "botToken" });
      setTgBotToken("");
      setTgVerifiedReadyToSave(false);
      setTgFeedback({ type: "info", message: "تم مسح رمز Telegram Bot Token بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر مسح الرمز.";
      setTgFeedback({ type: "error", message: msg });
    } finally {
      setTgSaving(false);
    }
  };

  const fetchMetaOutbox = React.useCallback(async () => {
    setMetaOutboxLoading(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };
      const res = await orvaFetch("/api/integrations/meta-capi?limit=100&balanced=1&perEventLimit=35", {
        method: "GET",
        headers,
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data?.success && Array.isArray(data.events)) {
        setMetaOutboxEvents(data.events as MetaOutboxRow[]);
        setMetaInspectorDiag({
          configSummary: data.configSummary,
          outboxHealth: data.outboxHealth,
          cronHealth: data.cronHealth,
        });
      }
    } catch {
      // Non-fatal in offline/demo environments
    } finally {
      setMetaOutboxLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (activeSection === "meta") {
      void fetchMetaOutbox();
    }
  }, [activeSection, fetchMetaOutbox]);

  // ── Meta Pixel Handlers ─────────────────────────────────────────────────────
  const handleSaveMeta = async () => {
    setMetaSaving(true);
    setMetaFeedback(null);
    setMetaTestDiagnostic(null);
    try {
      if (metaPixelId.trim() && !/^\d{12,20}$/.test(metaPixelId.trim())) {
        throw new Error("معرف Pixel ID يجب أن يتكون من 12 إلى 20 رقماً فقط.");
      }

      if (metaScope === "selected" && metaPages.length === 0) {
        throw new Error("اختر صفحة واحدة على الأقل عند تفعيل النطاق المحدّد.");
      }

      const parsedRate = Number(metaUsdToDzdRate);
      if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
        throw new Error("سعر صرف الدولار (DZD / USD) يجب أن يكون رقماً موجباً أكبر من 0.");
      }

      const payload: Record<string, unknown> = {
        enabled: metaEnabled,
        capiEnabled: metaCapiEnabled,
        orderDeliveredEnabled: metaOrderDeliveredEnabled,
        pixelId: metaPixelId.trim(),
        metaAppId: metaAppId.trim(),
        metaAdAccountId: metaAdAccountId.trim(),
        testEventCode: metaTestEventCode.trim(),
        usdToDzdRate: parsedRate,
        scope: metaScope,
        pages: metaScope === "all" ? STOREFRONT_PAGE_OPTIONS.map((p) => p.path) : metaPages,
      };
      if (metaCapiToken.trim()) {
        payload.capiToken = metaCapiToken.trim();
      }
      if (metaAppSecret.trim()) {
        payload.metaAppSecret = metaAppSecret.trim();
      }
      if (metaAdsToken.trim()) {
        payload.metaAdsAccessToken = metaAdsToken.trim();
      }

      const saveRes = await callSettingsApi({ action: "save", metaPixel: payload });
      if (saveRes?.success === false) {
        throw new Error(saveRes.message || "تعذر حفظ إعدادات Meta Pixel.");
      }
      setMetaCapiToken("");
      setMetaAppSecret("");
      setMetaAdsToken("");
      setMetaVerifiedReadyToSave(false);
      setMetaFeedback({
        type: "success",
        message: "تم حفظ وتثبيت إعدادات Meta Pixel & CAPI لمتجر SPEAR DZ بنجاح.",
      });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر حفظ إعدادات Meta Pixel.";
      setMetaFeedback({ type: "error", message: msg });
    } finally {
      setMetaSaving(false);
    }
  };

  const handleClearMetaPixelId = async () => {
    if (!confirm("هل أنت متأكد من إزالة معرّف Meta Pixel من الخادم؟ سيتوقف التتبع في المتصفح.")) return;
    setMetaSaving(true);
    try {
      await callSettingsApi({ action: "delete", integration: "metaPixel", field: "pixelId" });
      setMetaPixelId("");
      setMetaFeedback({ type: "info", message: "تم إزالة معرّف Meta Pixel بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر إزالة معرّف البكسل.";
      setMetaFeedback({ type: "error", message: msg });
    } finally {
      setMetaSaving(false);
    }
  };

  const handleTestMeta = async () => {
    setMetaTesting(true);
    setMetaFeedback(null);
    setMetaTestDiagnostic(null);
    try {
      const parsedUsdRate = Number(metaUsdToDzdRate);
      const res = await callSettingsApi({
        action: "test",
        integration: "metaPixel",
        pixelId: metaPixelId.trim() || undefined,
        ...(metaCapiToken.trim() ? { capiToken: metaCapiToken.trim() } : {}),
        testEventCode: metaTestEventCode.trim(),
        usdToDzdRate: Number.isFinite(parsedUsdRate) && parsedUsdRate > 0 ? parsedUsdRate : 245,
      });
      const test = res.testResult;
      setMetaTestDiagnostic({
        apiVersion: test.apiVersion,
        httpStatus: test.httpStatus,
        eventsReceived: test.eventsReceived,
        fbtraceId: test.fbtraceId,
        testEventCode: test.testEventCode,
        usdToDzdRate: test.usdToDzdRate,
        sampleOrderDzd: test.sampleOrderDzd,
        sampleOrderUsd: test.sampleOrderUsd,
      });
      setMetaVerifiedReadyToSave(true);
      if (test.success) {
        setMetaFeedback({
          type: "success",
          message: `${test.message || `تم إرسال حدث الاختبار بنجاح إلى Meta (${test.pixelId || metaPixelId}).`} — المتغيرات جاهزة الآن؛ اضغط «حفظ إعدادات Meta بعد الفحص» لتثبيتها دون فقدان أي تعديل.`,
        });
      } else {
        setMetaFeedback({
          type: "error",
          message: test.message || "فشل اختبار Meta CAPI. يمكنك تعديل المتغيرات وإعادة الفحص أو حفظها الآن.",
        });
      }
      void fetchMetaOutbox();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل فحص تكوين Meta Pixel.";
      setMetaFeedback({ type: "error", message: msg });
    } finally {
      setMetaTesting(false);
    }
  };

  const handleRetryMetaOutboxEvent = async (id: string) => {
    setMetaOutboxBusyId(id);
    setMetaOutboxFeedback(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };
      const res = await orvaFetch("/api/integrations/meta-capi", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "retry", id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `فشلت إعادة الإرسال (HTTP ${res.status})`);
      }
      setMetaOutboxFeedback({
        type: "success",
        message: data.alreadySent ? "الحدث مرسل مسبقاً بنجاح." : "تمت إعادة محاولة إرسال الحدث بنجاح.",
      });
      await fetchMetaOutbox();
    } catch (err: unknown) {
      setMetaOutboxFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "تعذر إعادة إرسال الحدث.",
      });
    } finally {
      setMetaOutboxBusyId(null);
    }
  };

  const handleFlushMetaOutbox = async () => {
    setMetaOutboxBusyId("__flush__");
    setMetaOutboxFeedback(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };
      const res = await orvaFetch("/api/integrations/meta-capi", {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "flush" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `فشل دفع الأحداث المعلقة (HTTP ${res.status})`);
      }
      const f = data.flushResult ?? {};
      setMetaOutboxFeedback({
        type: "success",
        message: `تمت معالجة ${f.claimed ?? 0} حدث (ناجح: ${f.sent ?? 0} · مؤجل: ${f.retried ?? 0} · فشل دائم: ${f.permanentFailed ?? 0}).`,
      });
      await fetchMetaOutbox();
    } catch (err: unknown) {
      setMetaOutboxFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "تعذر دفع الأحداث المعلقة.",
      });
    } finally {
      setMetaOutboxBusyId(null);
    }
  };

  const handleClearMetaToken = async () => {
    if (!confirm("هل أنت متأكد من مسح رمز Meta Conversions API Token من الخادم؟")) return;
    setMetaSaving(true);
    try {
      await callSettingsApi({ action: "delete", integration: "metaPixel", field: "capiToken" });
      setMetaCapiToken("");
      setMetaFeedback({ type: "info", message: "تم مسح رمز Meta CAPI Token بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر مسح الرمز.";
      setMetaFeedback({ type: "error", message: msg });
    } finally {
      setMetaSaving(false);
    }
  };

  const handleConnectMetaAdsOAuth = async () => {
    setAdsOAuthBusy(true);
    setMetaFeedback(null);
    try {
      const res = await orvaFetch("/api/integrations/meta-oauth/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ action: "start", target: "ads" }),
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        authorizeUrl?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.success || !data.authorizeUrl) {
        throw new Error(data?.error ?? "تعذر بدء ربط حساب إعلانات Meta.");
      }
      window.location.assign(data.authorizeUrl);
    } catch (err: unknown) {
      setMetaFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "تعذر بدء ربط حساب إعلانات Meta.",
      });
    } finally {
      setAdsOAuthBusy(false);
    }
  };

  const handleDisconnectMetaAds = async () => {
    const confirmed = await confirmAction({
      title: "إزالة حساب إعلانات Meta المربوط؟",
      description:
        "سيتم حذف رمز قراءة الإعلانات (ads_read) ومعرّف الحساب الإعلاني من هذا المتجر وسحب صلاحية التطبيق عند Meta دون التأثير على Pixel أو CAPI.",
      confirmLabel: "إزالة الحساب",
      destructive: true,
    });
    if (!confirmed) return;

    setAdsOAuthBusy(true);
    setMetaFeedback(null);
    try {
      const res = await orvaFetch("/api/integrations/meta-oauth/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ action: "disconnect", target: "ads" }),
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.success) {
        throw new Error(data?.error ?? "تعذر إزالة حساب إعلانات Meta.");
      }
      setMetaAdAccountId("");
      setMetaAdsToken("");
      setMetaFeedback({
        type: "success",
        message: data.message ?? "تم فصل وإزالة حساب إعلانات Meta بنجاح.",
      });
      await fetchSettings();
    } catch (err: unknown) {
      setMetaFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "تعذر إزالة حساب إعلانات Meta.",
      });
    } finally {
      setAdsOAuthBusy(false);
    }
  };

  // ── TikTok Pixel Handlers ───────────────────────────────────────────────────
  const handleSaveTikTokPixel = async () => {
    setTtPixelSaving(true);
    setTtPixelFeedback(null);
    try {
      const cleanId = ttPixelId.trim();
      if (cleanId && !/^[A-Za-z0-9_-]{8,40}$/.test(cleanId)) {
        throw new Error("معرّف TikTok Pixel ID يجب أن يتكون من 8 إلى 40 حرفاً أو رقماً إنجليزياً فقط.");
      }
      if (ttPixelScope === "selected" && ttPixelPages.length === 0) {
        throw new Error("اختر صفحة واحدة على الأقل عند تفعيل النطاق المحدّد.");
      }

      await callSettingsApi({
        action: "save",
        tiktokPixel: {
          enabled: ttPixelEnabled,
          pixelId: cleanId,
          ...(ttEventsApiToken.trim() ? { eventsApiToken: ttEventsApiToken.trim() } : {}),
          scope: ttPixelScope,
          pages: ttPixelScope === "all" ? STOREFRONT_PAGE_OPTIONS.map((p) => p.path) : ttPixelPages,
        },
      });
      setTtEventsApiToken("");
      setTtPixelFeedback({
        type: "success",
        message: "تم حفظ إعدادات TikTok Pixel وتحديث التتبع في <head> لصفحات المتجر بنجاح.",
      });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر حفظ إعدادات TikTok Pixel.";
      setTtPixelFeedback({ type: "error", message: msg });
    } finally {
      setTtPixelSaving(false);
    }
  };

  const handleTestTikTokPixel = async () => {
    setTtPixelTesting(true);
    setTtPixelFeedback(null);
    try {
      const res = await callSettingsApi({
        action: "test",
        integration: "tiktokPixel",
        pixelId: ttPixelId.trim(),
      });
      const test = res.testResult;
      setTtPixelFeedback({
        type: test.configured ? "success" : "error",
        message: test.message || "تعذر التحقق من معرّف TikTok Pixel.",
      });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل فحص تكوين TikTok Pixel.";
      setTtPixelFeedback({ type: "error", message: msg });
    } finally {
      setTtPixelTesting(false);
    }
  };

  const handleClearTikTokPixelId = async () => {
    if (!confirm("هل أنت متأكد من إزالة معرّف TikTok Pixel من المتجر؟ سيتوقف حقن البكسل.")) return;
    setTtPixelSaving(true);
    try {
      await callSettingsApi({ action: "delete", integration: "tiktokPixel", field: "pixelId" });
      setTtPixelId("");
      setTtPixelFeedback({ type: "info", message: "تمت إزالة معرّف TikTok Pixel بنجاح." });
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر إزالة معرّف TikTok Pixel.";
      setTtPixelFeedback({ type: "error", message: msg });
    } finally {
      setTtPixelSaving(false);
    }
  };

  // ── SPEAR DZ Agent AI (Gemini) Handlers ─────────────────────────────────────
  const handleSaveGeminiAi = async () => {
    setGeminiSaving(true);
    setGeminiFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        enabled: geminiEnabled,
        name: geminiName.trim() || "SPEAR DZ Agent AI",
        projectName: geminiProjectName.trim() || "projects/347934146406",
        projectNumber: geminiProjectNumber.trim() || "347934146406",
        model: geminiModel.trim() || "auto",
      };
      if (geminiApiKey.trim()) {
        payload.apiKey = geminiApiKey.trim();
      }

      await callSettingsApi({
        action: "save",
        geminiAi: payload,
      });
      setGeminiApiKey("");
      setGeminiFeedback({
        type: "success",
        message: "تم حفظ إعدادات SPEAR DZ Agent AI (Google Gemini API) وتحديث النظام بنجاح.",
      });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("orva:gemini-settings-updated"));
      }
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر حفظ إعدادات SPEAR DZ Agent AI.";
      setGeminiFeedback({ type: "error", message: msg });
    } finally {
      setGeminiSaving(false);
    }
  };

  const handleTestGeminiAiReport = async () => {
    setGeminiTesting(true);
    setGeminiFeedback(null);
    setGeminiTestReport(null);
    setGeminiTestSnapshot(null);
    setGeminiResolvedModel(null);
    try {
      const res = await callSettingsApi({
        action: "test",
        integration: "geminiAi",
        name: geminiName,
        projectName: geminiProjectName,
        projectNumber: geminiProjectNumber,
        apiKey: geminiApiKey.trim(),
        model: geminiModel || "auto",
      });
      const test = res.testResult;
      if (test?.configured && test?.authenticated) {
        if (test.model) {
          setGeminiResolvedModel(test.model);
        }
        setGeminiFeedback({
          type: "success",
          message: test.message,
        });
        if (test.reportText) {
          setGeminiTestReport(test.reportText);
        }
        if (test.snapshot) {
          setGeminiTestSnapshot({
            ...test.snapshot,
            latencyMs: test.latencyMs,
          });
        }
      } else {
        setGeminiFeedback({
          type: "error",
          message: test?.message || "تعذّر الاتصال بمحرك Google Gemini أو المفتاح غير صالح.",
        });
      }
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر إجراء اختبار التقارير عبر Gemini.";
      setGeminiFeedback({ type: "error", message: msg });
    } finally {
      setGeminiTesting(false);
    }
  };

  const handleClearGeminiKey = async () => {
    if (!confirm("هل أنت متأكد من رغبتك في مسح مفتاح Gemini API Key من الخادم؟")) return;
    setGeminiSaving(true);
    setGeminiFeedback(null);
    setGeminiTestReport(null);
    setGeminiTestSnapshot(null);
    setGeminiResolvedModel(null);
    try {
      await callSettingsApi({ action: "delete", integration: "geminiAi", field: "apiKey" });
      setGeminiApiKey("");
      setGeminiFeedback({ type: "info", message: "تم مسح مفتاح Gemini API Key بنجاح." });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("orva:gemini-settings-updated"));
      }
      await fetchSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر مسح مفتاح API.";
      setGeminiFeedback({ type: "error", message: msg });
    } finally {
      setGeminiSaving(false);
    }
  };

  const effectivePreviewModel =
    geminiModel && geminiModel !== "auto" ? geminiModel : geminiResolvedModel || "gemini-flash-lite-latest";

  const handleCopyReport = () => {
    if (!geminiTestReport) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(geminiTestReport);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    }
  };

  const isRedexConfigured = Boolean(serverSettings?.redex?.isConfigured);
  const isTgConfigured = Boolean(serverSettings?.telegram?.isConfigured);
  const isMetaConfigured = Boolean(serverSettings?.metaPixel?.isConfigured);
  const hasMetaCapi = Boolean(serverSettings?.metaPixel?.hasCapiToken);
  const isTikTokPixelConfigured = Boolean(serverSettings?.tiktokPixel?.isConfigured);
  const isGeminiConfigured = Boolean(serverSettings?.geminiAi?.isConfigured || geminiApiKey.trim());
  const isDeliveryReady = Boolean(isRedexConfigured || serverSettings?.ecotrack?.isConfigured);
  const isAdsReady = Boolean(
    isMetaConfigured || isTikTokPixelConfigured || tiktokStatusSummary.badgeStatus === "connected",
  );
  const isMessagingReady = Boolean(isTgConfigured || whatsappConfig.enabled);
  const isAppsReady = Boolean(
    appsConfig.outgoingWebhookEnabled || appsConfig.catalogFeedEnabled || appsConfig.googleSheetsSyncEnabled,
  );

  const isMetaActive = isMetaConfigured && (metaEnabled || metaCapiEnabled);
  const isTikTokActive = isTikTokPixelConfigured || tiktokStatusSummary.badgeStatus === "connected";

  const navSections: ReadonlyArray<{ id: SettingsSectionId; label: string; active: boolean }> = [
    { id: "meta", label: "Meta", active: isMetaActive },
    { id: "tiktok", label: "TikTok", active: isTikTokActive },
    { id: "telegram", label: "Telegram", active: isTgConfigured },
    { id: "couriers", label: "Couriers", active: isDeliveryReady },
    { id: "store", label: "Store", active: Boolean(brandName.trim()) },
  ];

  return (
    <Tabs
      value={activeSection}
      onValueChange={(value) => {
        if (
          value === "meta" ||
          value === "tiktok" ||
          value === "telegram" ||
          value === "couriers" ||
          value === "store"
        ) {
          setActiveSection(value);
        }
      }}
      className="flex flex-col gap-8"
      dir="rtl"
    >
      <nav aria-label="أقسام الإعدادات">
        <TabsList
          variant="line"
          className="flex h-auto w-full flex-row justify-start gap-2 overflow-x-auto border-0 bg-transparent p-0"
        >
          {navSections.map((section) => (
            <TabsTrigger
              key={section.id}
              value={section.id}
              className="flex-none justify-start gap-2 rounded-none border-0 px-3 py-2 font-medium text-muted-foreground text-sm after:hidden data-active:bg-muted/60 data-active:text-foreground"
            >
              <span
                className={`inline-block size-1.5 shrink-0 rounded-full ${
                  section.active ? "bg-success" : "bg-muted-foreground/40"
                }`}
                aria-hidden="true"
              />
              <span>{section.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </nav>

      <div className="min-w-0">
        <TabsContent value="meta" className="mt-0">
          <MetaSettingsSection
            enabled={metaEnabled}
            onEnabledChange={setMetaEnabled}
            capiEnabled={metaCapiEnabled}
            onCapiEnabledChange={setMetaCapiEnabled}
            orderDeliveredEnabled={metaOrderDeliveredEnabled}
            onOrderDeliveredEnabledChange={setMetaOrderDeliveredEnabled}
            pixelId={metaPixelId}
            onPixelIdChange={setMetaPixelId}
            capiToken={metaCapiToken}
            onCapiTokenChange={setMetaCapiToken}
            showToken={showMetaToken}
            onToggleShowToken={() => setShowMetaToken((prev) => !prev)}
            hasSavedToken={hasMetaCapi}
            tokenMask={serverSettings?.metaPixel?.capiTokenMask}
            isPixelConfigured={isMetaConfigured}
            testEventCode={metaTestEventCode}
            onTestEventCodeChange={setMetaTestEventCode}
            usdToDzdRate={metaUsdToDzdRate}
            onUsdToDzdRateChange={setMetaUsdToDzdRate}
            scope={metaScope}
            onScopeChange={setMetaScope}
            pages={metaPages}
            onPagesChange={setMetaPages}
            pageOptions={STOREFRONT_PAGE_OPTIONS}
            saving={metaSaving}
            testing={metaTesting}
            feedback={metaFeedback}
            testDiagnostic={metaTestDiagnostic}
            outboxEvents={metaOutboxEvents}
            inspectorDiag={metaInspectorDiag}
            outboxLoading={metaOutboxLoading}
            outboxBusyId={metaOutboxBusyId}
            outboxFeedback={metaOutboxFeedback}
            onSave={() => void handleSaveMeta()}
            onTest={() => void handleTestMeta()}
            onClearPixelId={() => void handleClearMetaPixelId()}
            onClearToken={() => void handleClearMetaToken()}
            onRefreshOutbox={() => void fetchMetaOutbox()}
            onFlushOutbox={() => void handleFlushMetaOutbox()}
            onRetryOutboxEvent={(id) => void handleRetryMetaOutboxEvent(id)}
            metaAppId={metaAppId}
            onMetaAppIdChange={setMetaAppId}
            metaAppSecret={metaAppSecret}
            onMetaAppSecretChange={setMetaAppSecret}
            hasSavedAppSecret={Boolean(serverSettings?.metaPixel?.hasMetaAppSecret)}
            appSecretMask={serverSettings?.metaPixel?.metaAppSecretMask}
            metaAdAccountId={metaAdAccountId}
            onMetaAdAccountIdChange={setMetaAdAccountId}
            metaAdsToken={metaAdsToken}
            onMetaAdsTokenChange={setMetaAdsToken}
            hasSavedAdsToken={Boolean(serverSettings?.metaPixel?.hasMetaAdsToken)}
            adsTokenMask={serverSettings?.metaPixel?.metaAdsTokenMask}
            connectedAdsAccountName={serverSettings?.metaPixel?.connectedAdsAccountName}
            adsConnectedVia={serverSettings?.metaPixel?.adsConnectedVia}
            onConnectAdsOAuth={handleConnectMetaAdsOAuth}
            onDisconnectAds={handleDisconnectMetaAds}
            adsOAuthBusy={adsOAuthBusy}
          />
        </TabsContent>

        <TabsContent value="tiktok" className="mt-0 space-y-4">
          {/* TikTok Pixel Head & Funnel Events Card */}
          <Card className="md:col-span-3">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 font-bold text-base">
                    <Tag className="size-4 text-slate-900 dark:text-slate-100" />
                    إعدادات TikTok Pixel — التتبع في &lt;head&gt; وأحداث المتجر
                  </CardTitle>
                  <CardDescription className="text-xs">
                    حقن كود TikTok Pixel داخل وسم &lt;head&gt; لجميع صفحات المتجر العامة مع استثناء لوحة التحكم
                    (/dashboard و /auth) وتفعيل أحداث PageView و ViewContent و InitiateCheckout و CompletePayment.
                  </CardDescription>
                </div>
                <StatusBadge
                  status={
                    isTikTokPixelConfigured ? (ttPixelEnabled ? "operational" : "not_connected") : "not_configured"
                  }
                  label={isTikTokPixelConfigured ? (ttPixelEnabled ? "مفعّل في <head>" : "متوقف مؤقتاً") : "غير مضبوط"}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {ttPixelFeedback && (
                <Alert variant={ttPixelFeedback.type === "error" ? "destructive" : "default"} className="py-2.5">
                  {ttPixelFeedback.type === "error" ? (
                    <AlertCircle className="size-4" />
                  ) : (
                    <CheckCircle2 className="size-4" />
                  )}
                  <AlertTitle className="font-bold text-xs">
                    {ttPixelFeedback.type === "error" ? "تنبيه" : "نجاح العملية"}
                  </AlertTitle>
                  <AlertDescription className="mt-0.5 text-xs">{ttPixelFeedback.message}</AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex items-center justify-between rounded-xl border bg-muted/20 p-3">
                  <div className="space-y-0.5">
                    <Label htmlFor="tiktok-pixel-toggle" className="cursor-pointer font-bold text-xs">
                      تفعيل TikTok Pixel في صفحات المتجر
                    </Label>
                    <div className="text-[11px] text-muted-foreground">
                      تشغيل ttq.load و ttq.page في &lt;head&gt; وأحداث الشراء دون التفعيل داخل لوحة الإدارة.
                    </div>
                  </div>
                  <Switch id="tiktok-pixel-toggle" checked={ttPixelEnabled} onCheckedChange={setTtPixelEnabled} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tiktok-pixel-id" className="font-semibold text-xs">
                    معرّف بيكسل تيك توك (TikTok Pixel ID):
                  </Label>
                  <Input
                    id="tiktok-pixel-id"
                    type="text"
                    placeholder="مثال: DC4QJAJC77U6QF2N05JG"
                    value={ttPixelId}
                    onChange={(e) => setTtPixelId(e.target.value)}
                    className="font-mono text-xs"
                    dir="ltr"
                  />
                  <div className="text-[11px] text-muted-foreground">الافتراضي المفعّل: DC4QJAJC77U6QF2N05JG</div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tiktok-events-api-token" className="font-semibold text-xs">
                    رمز Events API v1.3 لإرسال التسليم الفعلي (اختياري):
                  </Label>
                  <Input
                    id="tiktok-events-api-token"
                    type="password"
                    placeholder={
                      serverSettings?.tiktokPixel?.hasEventsApiToken
                        ? `مخزّن ومشفّر (${serverSettings.tiktokPixel.eventsApiTokenMask || "••••"})`
                        : "ألصق TikTok Events API Access Token (اختياري)"
                    }
                    value={ttEventsApiToken}
                    onChange={(e) => setTtEventsApiToken(e.target.value)}
                    className="font-mono text-xs"
                    dir="ltr"
                  />
                  <div className="text-[11px] text-muted-foreground">
                    يُستخدم لإرسال حدث OrderDelivered خادميّاً عند استلام الطرد فعلياً، وتُحجب عنه طلبيات السبام تلقائياً.
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border bg-muted/30 p-3 text-[11px]">
                <div className="font-semibold text-foreground">نطاق تشغيل TikTok Pixel</div>
                <div className="flex flex-col gap-2">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="tiktok-pixel-scope"
                      checked={ttPixelScope === "all"}
                      onChange={() => setTtPixelScope("all")}
                    />
                    <span>جميع صفحات المتجر العامة (باستثناء /dashboard و /auth)</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="tiktok-pixel-scope"
                      checked={ttPixelScope === "selected"}
                      onChange={() => setTtPixelScope("selected")}
                    />
                    <span>صفحات محددة فقط من المتجر</span>
                  </label>
                </div>
                {ttPixelScope === "selected" && (
                  <div className="grid gap-1.5 pt-1 sm:grid-cols-2">
                    {STOREFRONT_PAGE_OPTIONS.map((opt) => {
                      const checked = ttPixelPages.includes(opt.path);
                      return (
                        <label
                          key={`tt-${opt.path}`}
                          className="flex cursor-pointer items-center gap-2 rounded-lg border bg-background/60 px-2 py-1.5"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setTtPixelPages((prev) =>
                                checked ? prev.filter((p) => p !== opt.path) : [...prev, opt.path],
                              );
                            }}
                          />
                          <span className="leading-tight">{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </CardContent>
            <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleSaveTikTokPixel}
                  disabled={ttPixelSaving}
                  className="h-8 gap-1.5 text-xs"
                >
                  {ttPixelSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                  <span>حفظ TikTok Pixel</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleTestTikTokPixel}
                  disabled={ttPixelTesting || !ttPixelId.trim()}
                  className="h-8 gap-1.5 text-xs"
                >
                  {ttPixelTesting ? <Loader2 className="size-3.5 animate-spin" /> : <Zap className="size-3.5" />}
                  <span>فحص المعرّف</span>
                </Button>
              </div>
              {isTikTokPixelConfigured && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearTikTokPixelId}
                  disabled={ttPixelSaving}
                  className="h-8 gap-1.5 text-destructive text-xs hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                  <span>إزالة Pixel ID</span>
                </Button>
              )}
            </CardFooter>
          </Card>
          <TikTokLeadsIntegrationCard callbackParams={searchParams} onStatusChange={setTiktokStatusSummary} />
        </TabsContent>

        <TabsContent value="telegram" className="mt-0 space-y-4">
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 font-bold text-base">
                    <Bell className="size-4 text-primary" />
                    إشعارات تيليجرام اللحظية — بوت SPEAR DZ
                  </CardTitle>
                  <StatusBadge
                    status={serverSettings?.telegram?.status || "not_configured"}
                    label={isTgConfigured ? "متصل ونشط (SPEAR DZ)" : "غير مهيأ"}
                  />
                </div>
                <CardDescription className="text-xs">
                  استقبل إشعارات الطلبيات الجديدة فوراً عبر بوت SPEAR DZ، واختبر الإرسال الفعلي مع معاينة الرسالة قبل
                  تثبيت الحفظ.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                {tgFeedback && (
                  <Alert variant={tgFeedback.type === "error" ? "destructive" : "default"} className="py-2.5">
                    {tgFeedback.type === "error" ? (
                      <AlertCircle className="size-4" />
                    ) : (
                      <CheckCircle2 className="size-4" />
                    )}
                    <AlertTitle className="font-bold text-xs">
                      {tgFeedback.type === "error" ? "تنبيه" : "نتيجة الفحص والإرسال"}
                    </AlertTitle>
                    <AlertDescription className="mt-0.5 text-xs">{tgFeedback.message}</AlertDescription>
                  </Alert>
                )}

                <div className="flex items-center justify-between rounded-xl border bg-muted/20 p-3">
                  <div className="space-y-0.5">
                    <Label htmlFor="tg-toggle" className="cursor-pointer font-bold text-xs">
                      تفعيل إشعارات تيليجرام الفورية (SPEAR DZ Alerts)
                    </Label>
                    <div className="text-[11px] text-muted-foreground">
                      إرسال التنبيهات الفورية لقناة أو حساب الإدارة عند تسجيل طلبات جديدة.
                    </div>
                  </div>
                  <Switch id="tg-toggle" checked={tgEnabled} onCheckedChange={setTgEnabled} />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="tg-bot-token" className="font-semibold text-xs">
                        رمز بوت SPEAR DZ (Telegram Bot Token):
                      </Label>
                      {(isTgConfigured || Boolean(serverSettings?.telegram?.hasBotToken)) && (
                        <Badge variant="outline" className="border-emerald-300 text-[10px] text-emerald-600">
                          🔒 محفوظ ومحمي ({serverSettings?.telegram?.botTokenMask || "••••"})
                        </Badge>
                      )}
                    </div>
                    <div className="relative">
                      <Input
                        id="tg-bot-token"
                        type={showTgToken ? "text" : "password"}
                        autoComplete="off"
                        placeholder={
                          isTgConfigured || serverSettings?.telegram?.hasBotToken
                            ? `${serverSettings?.telegram?.botTokenMask || "••••••••••••••••••••"} (محفوظ على الخادم — اتركه فارغاً للإبقاء عليه)`
                            : "أدخل رمز Telegram Bot Token من @BotFather"
                        }
                        value={tgBotToken}
                        onChange={(e) => setTgBotToken(e.target.value)}
                        className="pr-16 font-mono text-xs"
                        dir="ltr"
                      />
                      <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-7 text-muted-foreground hover:text-foreground"
                          onClick={() => setShowTgToken((prev) => !prev)}
                          aria-label={showTgToken ? "إخفاء رمز بوت تيليجرام" : "إظهار رمز بوت تيليجرام"}
                        >
                          {showTgToken ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                        </Button>
                        <Key className="pointer-events-none size-3.5 text-muted-foreground" />
                      </div>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      يمكنك اختبار رمز جديد ومعاينة الإشعار قبل الضغط على زر الحفظ لتشفيره على الخادم.
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tg-chat-id" className="font-semibold text-xs">
                      معرّف القناة أو المحادثة (Telegram Chat ID):
                    </Label>
                    <Input
                      id="tg-chat-id"
                      type="text"
                      placeholder="مثال: -1003965560132 أو 123456789"
                      value={tgChatId}
                      onChange={(e) => setTgChatId(e.target.value)}
                      className="font-mono text-xs"
                      dir="ltr"
                    />
                    <div className="text-[11px] text-muted-foreground">
                      معرف القناة الإدارية أو المحادثة الخاصة باستقبال طلبيات SPEAR DZ.
                    </div>
                  </div>
                </div>

                {/* Quick Test & Send Test Alert Action Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-sky-50/40 p-3 dark:border-sky-900/50 dark:bg-sky-950/20">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSendTestTelegramAlert}
                      disabled={
                        tgSendingTestAlert ||
                        (!tgBotToken.trim() && !isTgConfigured && !serverSettings?.telegram?.hasBotToken) ||
                        !tgChatId.trim()
                      }
                      className="h-8 gap-1.5 border-sky-400 bg-background text-sky-700 text-xs hover:bg-sky-100/70 dark:text-sky-300 dark:hover:bg-sky-950/50"
                    >
                      {tgSendingTestAlert ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Send className="size-3.5" />
                      )}
                      <span>إرسال إشعار تجريبي (Send Test Alert)</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleTestTelegram}
                      disabled={tgTesting}
                      className="h-8 gap-1.5 bg-background text-xs"
                    >
                      {tgTesting ? <Loader2 className="size-3.5 animate-spin" /> : <Zap className="size-3.5" />}
                      <span>فحص اتصال البوت (getMe)</span>
                    </Button>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSaveTelegram}
                    disabled={tgSaving}
                    className={`h-8 gap-1.5 text-white text-xs ${
                      tgVerifiedReadyToSave ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    {tgSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                    <span>{tgVerifiedReadyToSave ? "حفظ إعدادات تيليجرام بعد الفحص" : "حفظ إعدادات تيليجرام"}</span>
                  </Button>
                </div>

                <div className="space-y-2 rounded-xl border bg-card p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-foreground">
                      {tgAlertPreview
                        ? "المعاينة الحية للإشعار التجريبي المُرسل:"
                        : "نموذج ومعاينة إشعار الطلب الجديد (SPEAR DZ):"}
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        tgVerifiedReadyToSave
                          ? "border-emerald-400 bg-emerald-50 text-[10px] text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "text-[10px]"
                      }
                    >
                      {tgVerifiedReadyToSave ? "✓ تم الفحص — جاهز للحفظ" : "تنسيق SPEAR DZ الرسمي"}
                    </Badge>
                  </div>
                  {tgAlertPreview ? (
                    <pre className="whitespace-pre-wrap break-words rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100 leading-relaxed dark:bg-muted dark:text-foreground">
                      {tgAlertPreview}
                    </pre>
                  ) : (
                    <div className="rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100 leading-relaxed dark:bg-muted dark:text-foreground">
                      ⚡ طلب جديد — SPEAR DZ: عرض النخبة 5 في 1 (PACK HIGH-TECH 5 EN 1 — 20,400 د.ج)
                      <br />
                      ━━━━━━━━━━━━━━━━━━
                      <br />🆔 رقم الطلب: SPDZ-20400
                      <br />👤 الاسم الكامل: أمين بن علي
                      <br />📱 رقم الهاتف: 0550123456
                      <br />📍 الولاية والبلدية: 16 - الجزائر العاصمة — باب الزوار
                      <br />🚚 نوع التوصيل: توصيل للمكتب (Stop Desk)
                      <br />📦 العرض والكمية: 1 قطعة — عرض النخبة 5 في 1 (PACK HIGH-TECH 5 EN 1)
                      <br />💵 سعر العرض: 20,400 د.ج · 🚚 التوصيل: 450 د.ج
                      <br />
                      ━━━━━━━━━━━━━━━━━━
                      <br />💰 المجموع الكلي (COD): 20,850 د.ج
                      <br />👉 {(process.env.NEXT_PUBLIC_APP_URL || "https://speardz.vercel.app").replace(/\/+$/, "")}
                      /dashboard/orders?orderId=SPDZ-20400
                    </div>
                  )}
                </div>

                {serverSettings?.telegram?.updatedAt && (
                  <div className="text-[10px] text-muted-foreground">
                    آخر تحديث: {new Date(serverSettings.telegram.updatedAt).toLocaleString("ar-DZ")}
                  </div>
                )}
              </CardContent>
              <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    onClick={handleSaveTelegram}
                    disabled={tgSaving}
                    className={`h-8 gap-1.5 text-white text-xs ${
                      tgVerifiedReadyToSave ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    {tgSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                    <span>{tgVerifiedReadyToSave ? "حفظ إعدادات تيليجرام بعد الفحص" : "حفظ إعدادات تيليجرام"}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSendTestTelegramAlert}
                    disabled={
                      tgSendingTestAlert ||
                      (!tgBotToken.trim() && !isTgConfigured && !serverSettings?.telegram?.hasBotToken) ||
                      !tgChatId.trim()
                    }
                    className="h-8 gap-1.5 text-xs"
                  >
                    {tgSendingTestAlert ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                    <span>إرسال إشعار تجريبي</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTestTelegram}
                    disabled={tgTesting}
                    className="h-8 gap-1.5 text-xs"
                  >
                    {tgTesting ? <Loader2 className="size-3.5 animate-spin" /> : <Zap className="size-3.5" />}
                    <span>فحص اتصال البوت (getMe)</span>
                  </Button>
                </div>
                {isTgConfigured && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleClearTelegram}
                    disabled={tgSaving}
                    className="h-8 gap-1.5 text-destructive text-xs hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                    <span>مسح التوكن</span>
                  </Button>
                )}
              </CardFooter>
            </Card>

            <WhatsAppUpsellSettingsCard
              whatsapp={whatsappConfig}
              upsell={upsellConfig}
              saving={waUpsellSaving}
              feedback={waUpsellFeedback}
              onSave={handleSaveWaUpsell}
              onClearCloudToken={handleClearWaCloudToken}
              onRefreshSettings={fetchSettings}
            />
          </div>
        </TabsContent>

        <TabsContent value="couriers" className="mt-0 space-y-4">
          <div className="space-y-4">
            <MultiCourierManagerCard />
          </div>
        </TabsContent>

        <TabsContent value="store" className="mt-0 space-y-6">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={fetchSettings} disabled={loading}>
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              تحديث الحالة
            </Button>
          </div>
          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader className="items-center text-center">
                <CardTitle className="flex items-center justify-center gap-2 font-bold text-base">
                  <Globe className="size-4 text-primary" />
                  هوية المتجر والإعدادات العامة
                </CardTitle>
                <CardDescription className="text-xs">الاسم التجاري، الشعار، ولغة الواجهة.</CardDescription>
              </CardHeader>
              <CardContent className="mx-auto flex w-full max-w-3xl flex-col gap-5 text-xs">
                <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3 rounded-xl border bg-card p-4 text-center">
                  <Label htmlFor="store-brand-name" className="font-semibold text-muted-foreground">
                    اسم المتجر
                  </Label>
                  <Input
                    id="store-brand-name"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="h-8 font-bold text-sm"
                  />
                  <div className="grid w-full gap-2 sm:grid-cols-2">
                    <select
                      aria-label="لغة المتجر"
                      value={storeLanguage}
                      onChange={(e) => setStoreLanguage(e.target.value as "ar" | "fr" | "en")}
                      className="h-8 rounded-md border bg-background px-2 text-xs"
                    >
                      <option value="ar">العربية</option>
                      <option value="fr">Français</option>
                      <option value="en">English</option>
                    </select>
                    <select
                      aria-label="وضع لغة المتجر"
                      value={languageMode}
                      onChange={(e) => setLanguageMode(e.target.value as "fixed" | "device")}
                      className="h-8 rounded-md border bg-background px-2 text-xs"
                    >
                      <option value="fixed">الإبقاء على لغة المتجر</option>
                      <option value="device">حسب لغة جهاز الزبون</option>
                    </select>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() =>
                      void callSettingsApi({
                        action: "save",
                        store: { brandName: brandName.trim() || "SPEAR DZ", language: storeLanguage, languageMode },
                      }).then(() => fetchSettings())
                    }
                  >
                    حفظ الاسم واللغة
                  </Button>
                </div>

                <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3 rounded-xl border bg-card p-4 text-center">
                  <div className="flex items-center justify-center gap-2 font-semibold text-foreground">
                    <ImageIcon className="size-4 text-primary" />
                    <span>شعار المتجر</span>
                    {storeLogoSaving && <Loader2 className="size-3.5 animate-spin text-primary" />}
                  </div>

                  {logoFeedback && (
                    <Alert variant={logoFeedback.type === "error" ? "destructive" : "default"} className="py-2 text-xs">
                      <AlertDescription>{logoFeedback.message}</AlertDescription>
                    </Alert>
                  )}

                  <div className="flex w-full flex-col items-center gap-3 pt-1">
                    <div className="flex h-16 w-36 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-background p-2 shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={storeLogoUrl} alt="شعار المتجر" className="h-full w-full object-contain" />
                    </div>
                    <div className="flex w-full flex-col items-center gap-2">
                      <div className="flex w-full items-center gap-2">
                        <Input
                          type="text"
                          value={storeLogoUrl}
                          onChange={(e) => setStoreLogoUrl(e.target.value)}
                          placeholder="مسار الشعار: /images/spear-logo.png أو رابط كامل"
                          className="h-8 font-mono text-xs"
                          dir="ltr"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleSaveLogo()}
                          disabled={storeLogoSaving || logoUploading}
                          className="h-8 shrink-0 text-xs"
                        >
                          حفظ
                        </Button>
                      </div>
                      <div className="flex w-full flex-col items-center gap-2">
                        <div className="w-full">
                          <FileDropzone
                            target="logo"
                            folder="branding"
                            multiple={false}
                            density="compact"
                            accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                            idleTitle="اسحب الشعار وأفلته هنا، أو اضغط للاختيار"
                            idleHint="PNG, JPG, WebP — يُحفظ في media.spear-dz.com/branding/"
                            prepareFile={prepareLogoFile}
                            onBusyChange={setLogoUploading}
                            onUploaded={(result) => {
                              if (result.url) setStoreLogoUrl(result.url);
                              setLogoFeedback({
                                type: "success",
                                message: "تم رفع الشعار إلى media.spear-dz.com/branding/ وتطبيقه بنجاح.",
                              });
                              void fetchSettings();
                            }}
                            onRemoved={() => {
                              setLogoFeedback(null);
                            }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setLogoPickerOpen(true)}
                            disabled={storeLogoSaving || logoUploading}
                            className="h-7 gap-1.5 text-xs"
                          >
                            <ImageIcon className="size-3" />
                            <span>من مكتبة الوسائط</span>
                          </Button>
                          <a href="/dashboard/media" className="text-xs text-primary hover:underline">
                            مكتبة الوسائط ←
                          </a>
                        </div>
                      </div>
                      <MediaPickerDialog
                        open={logoPickerOpen}
                        onOpenChange={setLogoPickerOpen}
                        multiple={false}
                        defaultFolder="branding"
                        onSelect={(urls) => {
                          if (urls[0]) void handleSaveLogo(urls[0]);
                        }}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          <div className="space-y-4">
            <ThemeFormCustomizerCard
              themeTemplate={themeTemplate}
              spreeTheme={spreeTheme}
              saving={themeSaving}
              feedback={themeFeedback}
              onSave={handleSaveThemeConfig}
            />
          </div>
          <div className="space-y-4">
            <Card className="border-emerald-500/30 shadow-xs">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2 font-bold text-base">
                      <Bot className="size-4 text-emerald-600" />
                      <span>إعدادات الذكاء الاصطناعي — {geminiName || "SPEAR DZ Agent AI"}</span>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      إدارة محرك الذكاء الاصطناعي المرتبط بنافذة المحادثة الذكية مع توجيه تلقائي لأسرع نموذج متاح وتوقف
                      آمن عند الانقطاع.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 text-xs">
                {geminiFeedback && (
                  <Alert variant={geminiFeedback.type === "error" ? "destructive" : "default"} className="py-2.5">
                    {geminiFeedback.type === "error" ? (
                      <AlertCircle className="size-4" />
                    ) : (
                      <CheckCircle2 className="size-4" />
                    )}
                    <AlertTitle className="font-bold text-xs">
                      {geminiFeedback.type === "error" ? "تنبيه" : "نتيجة العملية"}
                    </AlertTitle>
                    <AlertDescription className="mt-0.5 text-xs">{geminiFeedback.message}</AlertDescription>
                  </Alert>
                )}

                <div className="flex items-center justify-between rounded-xl border bg-muted/20 p-3.5">
                  <div className="space-y-0.5">
                    <Label htmlFor="gemini-tab-toggle" className="cursor-pointer font-bold text-xs">
                      تفعيل وكيل الذكاء الاصطناعي ({geminiName || "SPEAR DZ Agent AI"}) في لوحة التحكم
                    </Label>
                    <div className="text-[11px] text-muted-foreground">
                      إظهار بطاقة المحادثة الذكية العائمة وتمكين الاستعلام المباشر عن الطلبيات والتقارير عبر Google
                      Gemini API.
                    </div>
                  </div>
                  <Switch id="gemini-tab-toggle" checked={geminiEnabled} onCheckedChange={setGeminiEnabled} />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="gemini-tab-name" className="font-semibold text-xs">
                      اسم الوكيل (Name):
                    </Label>
                    <Input
                      id="gemini-tab-name"
                      type="text"
                      value={geminiName}
                      onChange={(e) => setGeminiName(e.target.value)}
                      placeholder="SPEAR DZ Agent AI"
                      className="font-medium text-xs"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gemini-tab-project-name" className="font-semibold text-xs">
                      اسم المشروع (Project Name):
                    </Label>
                    <Input
                      id="gemini-tab-project-name"
                      type="text"
                      value={geminiProjectName}
                      onChange={(e) => setGeminiProjectName(e.target.value)}
                      placeholder="projects/347934146406"
                      className="font-mono text-xs"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gemini-tab-project-number" className="font-semibold text-xs">
                      رقم المشروع (Project Number):
                    </Label>
                    <Input
                      id="gemini-tab-project-number"
                      type="text"
                      value={geminiProjectNumber}
                      onChange={(e) => setGeminiProjectNumber(e.target.value)}
                      placeholder="347934146406"
                      className="font-mono text-xs"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gemini-tab-model" className="font-semibold text-xs">
                      نموذج Gemini المعتمد (Model):
                    </Label>
                    <select
                      id="gemini-tab-model"
                      value={geminiModel}
                      onChange={(e) => setGeminiModel(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 font-mono text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      dir="ltr"
                    >
                      <option value="auto">auto (الاختيار التلقائي الذكي لأسرع نموذج شغال — موصى به)</option>
                      <option value="gemini-flash-lite-latest">gemini-flash-lite-latest (Fast Live ~1.2s)</option>
                      <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Live ~3.2s)</option>
                      <option value="gemini-3.5-flash">gemini-3.5-flash (Live ~7.4s)</option>
                      <option value="gemini-3.8-flash">gemini-3.8-flash</option>
                      <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="gemini-tab-api-key" className="font-semibold text-xs">
                        مفتاح Gemini API Key (X-goog-api-key):
                      </Label>
                      {isGeminiConfigured && (
                        <Badge variant="outline" className="border-emerald-300 text-[10px] text-emerald-600">
                          🔒 محفوظ ومحمي على الخادم
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        id="gemini-tab-api-key"
                        type={showGeminiKey ? "text" : "password"}
                        value={geminiApiKey}
                        onChange={(e) => setGeminiApiKey(e.target.value)}
                        placeholder={
                          isGeminiConfigured
                            ? `${serverSettings?.geminiAi?.apiKeyMask || "••••••••••••••••••••"} (محفوظ على الخادم — اتركه فارغاً للإبقاء عليه)`
                            : "أدخل مفتاح Gemini API (مثال: AQ.Ab8RN6...)"
                        }
                        className="flex-1 font-mono text-xs"
                        dir="ltr"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setShowGeminiKey((prev) => !prev)}
                        title={showGeminiKey ? "إخفاء المفتاح" : "إظهار المفتاح"}
                      >
                        {showGeminiKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      </Button>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      يُرسل المفتاح من الخادم فقط ويُحفظ بشكل آمن في قاعدة البيانات.
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="font-semibold text-xs">نقطة النهاية النشطة (Active Gemini Endpoint):</Label>
                    <Input
                      type="text"
                      readOnly
                      value={`https://generativelanguage.googleapis.com/v1beta/models/${effectivePreviewModel}:generateContent`}
                      className="bg-muted/40 font-mono text-[11px] text-muted-foreground"
                      dir="ltr"
                    />
                    <div className="text-[11px] text-muted-foreground">
                      {geminiModel === "auto"
                        ? "الوضع التلقائي يجرب أسرع نموذج عامل ويتخطى أي نموذج متعطل تلقائياً."
                        : "بوابة الوكيل الداخلية في المتجر: POST /api/ai-agent"}
                    </div>
                  </div>
                </div>

                {/* Live Test Snapshot & Full Report Display */}
                {(geminiTestSnapshot || geminiTestReport) && (
                  <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4" dir="rtl">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-emerald-700 text-xs dark:text-emerald-300">
                        <Zap className="size-4" />
                        <span>نتيجة الاختبار المباشر: التقارير الأخيرة لعدد الطلبيات والتقرير العام للمتجر</span>
                        {geminiResolvedModel && (
                          <Badge variant="outline" className="border-emerald-500/40 font-mono text-[10px]">
                            {geminiResolvedModel}
                            {geminiTestSnapshot?.latencyMs ? ` • ${geminiTestSnapshot.latencyMs}ms` : ""}
                          </Badge>
                        )}
                      </div>
                      {geminiTestReport && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCopyReport}
                          className="h-7 gap-1 text-[11px]"
                        >
                          {copiedReport ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                          <span>{copiedReport ? "تم نسخ التقرير" : "نسخ التقرير"}</span>
                        </Button>
                      )}
                    </div>

                    {geminiTestSnapshot && (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                        <div className="rounded-lg border bg-background/80 p-2.5">
                          <div className="text-[10px] text-muted-foreground">إجمالي الطلبيات</div>
                          <div className="font-extrabold font-mono text-sm">{geminiTestSnapshot.totalOrders}</div>
                        </div>
                        <div className="rounded-lg border bg-background/80 p-2.5">
                          <div className="text-[10px] text-muted-foreground">مسلّمة (Delivered)</div>
                          <div className="font-extrabold font-mono text-emerald-600 text-sm">
                            {geminiTestSnapshot.statusCounts.delivered}
                          </div>
                        </div>
                        <div className="rounded-lg border bg-background/80 p-2.5">
                          <div className="text-[10px] text-muted-foreground">قيد الانتظار / مؤكدة</div>
                          <div className="font-extrabold font-mono text-amber-600 text-sm">
                            {geminiTestSnapshot.statusCounts.pending + geminiTestSnapshot.statusCounts.confirmed}
                          </div>
                        </div>
                        <div className="rounded-lg border bg-background/80 p-2.5">
                          <div className="text-xs text-muted-foreground">مشحونة</div>
                          <div className="font-extrabold font-mono text-info-foreground dark:text-info text-sm">
                            {geminiTestSnapshot.statusCounts.shipped}
                          </div>
                        </div>
                        <div className="rounded-lg border bg-background/80 p-2.5">
                          <div className="text-[10px] text-muted-foreground">المبيعات المحصّلة</div>
                          <div className="font-extrabold font-mono text-emerald-600 text-sm">
                            {geminiTestSnapshot.deliveredRevenueDzd.toLocaleString("fr-DZ")} د.ج
                          </div>
                        </div>
                        <div className="rounded-lg border bg-background/80 p-2.5">
                          <div className="text-[10px] text-muted-foreground">شحنات Redex</div>
                          <div className="font-extrabold font-mono text-sm">{geminiTestSnapshot.redexTrackedCount}</div>
                        </div>
                      </div>
                    )}

                    {geminiTestReport && (
                      <div className="whitespace-pre-wrap rounded-lg border bg-background/90 p-3.5 font-sans text-foreground text-xs leading-relaxed">
                        {geminiTestReport}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>

              <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSaveGeminiAi}
                    disabled={geminiSaving}
                    className="h-8 gap-1.5 bg-emerald-600 text-white text-xs hover:bg-emerald-700"
                  >
                    {geminiSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                    <span>حفظ إعدادات SPEAR DZ Agent AI</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleTestGeminiAiReport}
                    disabled={geminiTesting || (!isGeminiConfigured && !geminiApiKey.trim())}
                    className="h-8 gap-1.5 border-emerald-500/40 text-emerald-700 text-xs hover:bg-emerald-500/10 dark:text-emerald-300"
                  >
                    {geminiTesting ? <Loader2 className="size-3.5 animate-spin" /> : <Zap className="size-3.5" />}
                    <span>اختبار التقارير الأخيرة لعدد الطلبيات والتقارير العامة للمتجر</span>
                  </Button>
                </div>

                {isGeminiConfigured && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearGeminiKey}
                    disabled={geminiSaving}
                    className="h-8 gap-1.5 text-destructive text-xs hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                    <span>مسح مفتاح API</span>
                  </Button>
                )}
              </CardFooter>
            </Card>

            <ImageStudioProviderCard
              value={imageStudioConfig}
              saving={imageStudioSaving}
              feedback={imageStudioFeedback}
              onSave={handleSaveImageStudioConfig}
              onClearSecret={handleClearImageStudioSecret}
            />
          </div>
          <div className="space-y-4">
            <AppsExtensionsHub
              config={appsConfig}
              saving={appsSaving}
              testingWebhook={appsWebhookTesting}
              feedback={appsFeedback}
              onSave={handleSaveAppsExtensions}
              onTestWebhook={handleTestAppsWebhook}
              onClearWebhookSecret={handleClearAppsWebhookSecret}
            />
          </div>
        </TabsContent>
      </div>
    </Tabs>
  );
}
