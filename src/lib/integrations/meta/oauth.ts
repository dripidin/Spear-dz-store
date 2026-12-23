/**
 * SPEAR DZ — Unified Meta OAuth Helper (WhatsApp Cloud Business + Meta Marketing API)
 *
 * Server-only module: handles HMAC-signed CSRF state, timing-safe double-submit cookie verification,
 * Meta OAuth code exchange, automatic discovery of WhatsApp WABA/Phone Number ID & Ad Account ID,
 * and clean permission revocation on disconnect. Never leaks App Secret or tokens.
 */

import { normalizeAlgerianPhoneForWhatsApp } from "@/lib/conversion/whatsapp-config";
import { assertSafeExternalHttpsUrl } from "@/lib/security/url-guard";
import { getAdminSettingsInternal, saveSettingsInternal } from "@/lib/settings/server";

import crypto from "node:crypto";

export type MetaOAuthTarget = "whatsapp" | "ads";

export const META_OAUTH_STATE_COOKIE_NAME = "sdz_meta_oauth_state";
export const META_OAUTH_CALLBACK_PATH = "/api/integrations/meta-oauth/callback/";
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString("hex");

function getSigningSecret(): string {
  const candidates = [
    process.env.ADMIN_SESSION_SECRET,
    process.env.META_TOKEN_ENCRYPTION_KEY,
    process.env.META_APP_SECRET,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length >= 16) return c.trim();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

export interface MetaOAuthReadiness {
  appId: string;
  hasAppId: boolean;
  hasAppSecret: boolean;
  oauthReady: boolean;
  missingEnvVars: string[];
}

export const DEFAULT_META_APP_ID = "1192130623273217";
const LEGACY_SYSTEM_USER_ID_TYPO = "61597768149783";

export async function getMetaOAuthReadiness(): Promise<MetaOAuthReadiness> {
  const settings = await getAdminSettingsInternal().catch(() => null);
  const rawDbAppId = String(settings?.metaPixel?.metaAppId ?? "")
    .replace(/[^\d]/g, "")
    .trim();
  const dbAppId = rawDbAppId && rawDbAppId !== LEGACY_SYSTEM_USER_ID_TYPO ? rawDbAppId : "";
  const rawEnvAppId = String(process.env.META_APP_ID ?? process.env.NEXT_PUBLIC_META_APP_ID ?? "")
    .replace(/[^\d]/g, "")
    .trim();
  const envAppId = rawEnvAppId && rawEnvAppId !== LEGACY_SYSTEM_USER_ID_TYPO ? rawEnvAppId : "";
  const appId = dbAppId || envAppId || DEFAULT_META_APP_ID;
  const appSecret = String(process.env.META_APP_SECRET ?? "").trim();

  const missingEnvVars: string[] = [];
  if (!appId) missingEnvVars.push("META_APP_ID (أو Meta App ID في الإعدادات)");
  if (!appSecret) missingEnvVars.push("META_APP_SECRET (متغير بيئة على الخادم)");

  return {
    appId,
    hasAppId: Boolean(appId),
    hasAppSecret: Boolean(appSecret),
    oauthReady: Boolean(appId && appSecret),
    missingEnvVars,
  };
}

export function createSignedMetaOAuthState(target: MetaOAuthTarget): string {
  const payload = {
    nonce: crypto.randomBytes(24).toString("hex"),
    target,
    iat: Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSigningSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySignedMetaOAuthState(
  state: string,
  cookieState: string | null,
): { valid: true; target: MetaOAuthTarget } | { valid: false; reason: string } {
  const rawState = state.trim();
  const rawCookie = (cookieState ?? "").trim();
  if (!rawState || !rawCookie) {
    return { valid: false, reason: "missing_state_cookie" };
  }
  const bufState = Buffer.from(rawState, "utf8");
  const bufCookie = Buffer.from(rawCookie, "utf8");
  if (bufState.length !== bufCookie.length || !crypto.timingSafeEqual(bufState, bufCookie)) {
    return { valid: false, reason: "state_cookie_mismatch" };
  }

  const dotIdx = rawState.lastIndexOf(".");
  if (dotIdx <= 0) {
    return { valid: false, reason: "malformed_state" };
  }
  const encoded = rawState.slice(0, dotIdx);
  const sig = rawState.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac("sha256", getSigningSecret()).update(encoded).digest("base64url");
  const bufSig = Buffer.from(sig, "utf8");
  const bufExpected = Buffer.from(expectedSig, "utf8");
  if (bufSig.length !== bufExpected.length || !crypto.timingSafeEqual(bufSig, bufExpected)) {
    return { valid: false, reason: "invalid_state_signature" };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      target?: unknown;
      iat?: unknown;
    };
    const iat = Number(parsed.iat ?? 0);
    if (!Number.isFinite(iat) || Date.now() - iat > OAUTH_STATE_TTL_MS || iat - Date.now() > 60_000) {
      return { valid: false, reason: "state_expired" };
    }
    const target: MetaOAuthTarget = parsed.target === "ads" ? "ads" : "whatsapp";
    return { valid: true, target };
  } catch {
    return { valid: false, reason: "malformed_state_payload" };
  }
}

export async function buildMetaOAuthAuthorizationUrl(params: {
  target: MetaOAuthTarget;
  redirectUri: string;
}): Promise<{ authorizeUrl: string; state: string }> {
  const readiness = await getMetaOAuthReadiness();
  if (!readiness.appId || !readiness.hasAppSecret) {
    throw new Error(
      `تكوين Meta App غير مكتمل (${readiness.missingEnvVars.join(" • ")}). أضف المعرفات ثم أعد المحاولة.`,
    );
  }

  const state = createSignedMetaOAuthState(params.target);
  const scope =
    params.target === "whatsapp"
      ? "whatsapp_business_management,whatsapp_business_messaging,business_management"
      : "ads_read,business_management";

  const url = new URL("https://www.facebook.com/v25.0/dialog/oauth");
  url.searchParams.set("client_id", readiness.appId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("scope", scope);
  url.searchParams.set("response_type", "code");

  return { authorizeUrl: url.toString(), state };
}

interface DiscoveredWhatsappAssets {
  wabaId: string;
  phoneNumberId: string;
  accountName: string;
  displayPhoneNormalized: string | null;
}

async function discoverWhatsappAssets(accessToken: string): Promise<DiscoveredWhatsappAssets> {
  const endpoint =
    "https://graph.facebook.com/v25.0/me/businesses?fields=id,name,owned_whatsapp_business_accounts{id,name,phone_numbers{id,display_phone_number,verified_name}}&limit=10";
  await assertSafeExternalHttpsUrl(endpoint);

  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => null)) as {
    data?: Array<{
      id?: string;
      name?: string;
      owned_whatsapp_business_accounts?: {
        data?: Array<{
          id?: string;
          name?: string;
          phone_numbers?: {
            data?: Array<{ id?: string; display_phone_number?: string; verified_name?: string }>;
          };
        }>;
      };
    }>;
  } | null;

  if (res.ok && Array.isArray(json?.data)) {
    for (const biz of json.data) {
      const wabas = biz.owned_whatsapp_business_accounts?.data ?? [];
      for (const waba of wabas) {
        const phone = waba.phone_numbers?.data?.[0];
        if (waba.id && phone?.id) {
          const displayLabel = [phone.verified_name || waba.name || biz.name, phone.display_phone_number]
            .filter(Boolean)
            .join(" · ");
          return {
            wabaId: String(waba.id).replace(/[^\d]/g, ""),
            phoneNumberId: String(phone.id).replace(/[^\d]/g, ""),
            accountName: displayLabel || "WhatsApp Business",
            displayPhoneNormalized: normalizeAlgerianPhoneForWhatsApp(phone.display_phone_number ?? null),
          };
        }
      }
      if (wabas[0]?.id) {
        return {
          wabaId: String(wabas[0].id).replace(/[^\d]/g, ""),
          phoneNumberId: "",
          accountName: wabas[0].name || biz.name || "WhatsApp Business",
          displayPhoneNormalized: null,
        };
      }
    }
  }

  return { wabaId: "", phoneNumberId: "", accountName: "Meta WhatsApp Connected", displayPhoneNormalized: null };
}

async function discoverPrimaryAdAccount(
  accessToken: string,
): Promise<{ adAccountId: string; accountName: string } | null> {
  const endpoint = "https://graph.facebook.com/v25.0/me/adaccounts?fields=id,name,account_status,currency&limit=10";
  await assertSafeExternalHttpsUrl(endpoint);

  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => null)) as {
    data?: Array<{ id?: string; name?: string; account_status?: number }>;
  } | null;

  if (!res.ok || !Array.isArray(json?.data) || json.data.length === 0) return null;
  const preferred = json.data.find((a) => a.account_status === 1 && a.id) ?? json.data[0];
  if (!preferred?.id) return null;
  const digits = String(preferred.id).replace(/^act_/i, "").replace(/[^\d]/g, "");
  if (!digits) return null;
  return {
    adAccountId: `act_${digits}`,
    accountName: (preferred.name ?? `Ad Account ${digits}`).trim(),
  };
}

export async function completeMetaOAuthExchange(params: {
  target: MetaOAuthTarget;
  code: string;
  redirectUri: string;
}): Promise<{ target: MetaOAuthTarget; accountLabel: string; warning?: string }> {
  const readiness = await getMetaOAuthReadiness();
  const appSecret = String(process.env.META_APP_SECRET ?? "").trim();
  if (!readiness.appId || !appSecret) {
    throw new Error("META_APP_ID أو META_APP_SECRET غير مضبوطين على الخادم.");
  }

  const tokenUrl = new URL("https://graph.facebook.com/v25.0/oauth/access_token");
  tokenUrl.searchParams.set("client_id", readiness.appId);
  tokenUrl.searchParams.set("client_secret", appSecret);
  tokenUrl.searchParams.set("redirect_uri", params.redirectUri);
  tokenUrl.searchParams.set("code", params.code);
  await assertSafeExternalHttpsUrl(tokenUrl.toString());

  const tokenRes = await fetch(tokenUrl.toString(), { signal: AbortSignal.timeout(10_000) });
  const tokenJson = (await tokenRes.json().catch(() => null)) as {
    access_token?: string;
    error?: { message?: string };
  } | null;

  const accessToken = tokenJson?.access_token?.trim() ?? "";
  if (!tokenRes.ok || !accessToken) {
    throw new Error(tokenJson?.error?.message ?? "تعذر استلام رمز الوصول من Meta.");
  }

  if (params.target === "whatsapp") {
    const assets = await discoverWhatsappAssets(accessToken);
    await saveSettingsInternal({
      whatsapp: {
        enabled: true,
        cloudApiEnabled: Boolean(assets.phoneNumberId),
        cloudAccessToken: accessToken,
        cloudPhoneNumberId: assets.phoneNumberId,
        wabaId: assets.wabaId,
        connectedAccountName: assets.accountName,
        connectedVia: "meta_oauth",
        useApprovedTemplate: true,
        ...(assets.displayPhoneNormalized ? { businessPhoneNumber: assets.displayPhoneNormalized } : {}),
      },
    });
    return {
      target: "whatsapp",
      accountLabel: assets.accountName,
      warning: assets.phoneNumberId ? undefined : "missing_whatsapp_phone_number",
    };
  }

  const adAcc = await discoverPrimaryAdAccount(accessToken);
  await saveSettingsInternal({
    metaPixel: {
      metaAppId: readiness.appId,
      metaAdsAccessToken: accessToken,
      adsConnectedVia: "meta_oauth",
      ...(adAcc ? { metaAdAccountId: adAcc.adAccountId, connectedAdsAccountName: adAcc.accountName } : {}),
    },
  });
  return {
    target: "ads",
    accountLabel: adAcc?.accountName ?? "Meta Ads Connected",
    warning: adAcc ? undefined : "no_ad_account_found",
  };
}
