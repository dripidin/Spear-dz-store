"use client";

import { useEffect, useState } from "react";

import Image from "next/image";
import Link from "next/link";

import { Flame, LayoutGrid, Package, Search, Wrench } from "lucide-react";

import { formatDzd, type NavProduct } from "@/lib/catalog/types";
import {
  resolveStorefrontLocale,
  STOREFRONT_DICTIONARY,
  type StorefrontLanguageMode,
  type StorefrontLocale,
} from "@/lib/i18n/storefront-dictionary";
import { shouldUseUnoptimizedImage } from "@/lib/media/image-utils";
import { SPEAR_CONTACT_PHONE_DISPLAY } from "@/lib/seo/storefront-schema";
import { normalizeStoreLogoUrl, OFFICIAL_STORE_LOGO_URL } from "@/lib/settings/settings-store";
import type { StorefrontSpreeThemeConfig, StoreThemeTemplateId } from "@/lib/settings/storefront-theme";

import { PhoneBadge } from "./phone-badge";

const NAV_ICONS = [Package, Flame, Wrench];

export function StorefrontHeader({
  products = [],
  logoUrl: initialLogoUrl,
  brandName: initialBrandName = "SPEAR DZ",
  language: initialLanguage = "ar",
  languageMode: initialLanguageMode = "fixed",
  themeTemplate: initialThemeTemplate = "spear_cupertino",
  showSearch: initialShowSearch = false,
}: {
  products?: NavProduct[];
  logoUrl?: string;
  brandName?: string;
  language?: StorefrontLocale;
  languageMode?: StorefrontLanguageMode;
  themeTemplate?: StoreThemeTemplateId;
  showSearch?: boolean;
}) {
  const [logoUrl, setLogoUrl] = useState<string>(() => normalizeStoreLogoUrl(initialLogoUrl));
  const [brandName, setBrandName] = useState(initialBrandName);
  const [activeLocale, setActiveLocale] = useState<StorefrontLocale>(initialLanguage);
  const [activeThemeTemplate, setActiveThemeTemplate] = useState<StoreThemeTemplateId>(initialThemeTemplate);
  const [activeShowSearch, setActiveShowSearch] = useState<boolean>(initialShowSearch);

  useEffect(() => {
    setLogoUrl(normalizeStoreLogoUrl(initialLogoUrl));
  }, [initialLogoUrl]);

  useEffect(() => {
    setBrandName(initialBrandName);
  }, [initialBrandName]);

  useEffect(() => {
    setActiveLocale(
      resolveStorefrontLocale(
        initialLanguage,
        initialLanguageMode,
        typeof navigator !== "undefined" ? navigator.language : undefined,
      ),
    );
  }, [initialLanguage, initialLanguageMode]);

  useEffect(() => {
    setActiveThemeTemplate(initialThemeTemplate);
  }, [initialThemeTemplate]);

  useEffect(() => {
    setActiveShowSearch(initialShowSearch);
  }, [initialShowSearch]);

  useEffect(() => {
    let active = true;
    const applyPayload = (data: {
      logoUrl?: string;
      brandName?: string;
      language?: StorefrontLocale;
      languageMode?: StorefrontLanguageMode;
      themeTemplate?: StoreThemeTemplateId;
      spreeTheme?: StorefrontSpreeThemeConfig;
    }) => {
      if (!active || !data) return;
      if (data.logoUrl) setLogoUrl(normalizeStoreLogoUrl(data.logoUrl));
      if (data.brandName) setBrandName(data.brandName);
      if (data.themeTemplate) {
        setActiveThemeTemplate(data.themeTemplate);
        setActiveShowSearch(data.themeTemplate === "ecodrip_simple" && Boolean(data.spreeTheme?.showHeaderSearch));
      } else if (initialThemeTemplate === "ecodrip_simple" && data.spreeTheme) {
        setActiveShowSearch(Boolean(data.spreeTheme.showHeaderSearch));
      }
      if (data.language) {
        setActiveLocale(
          resolveStorefrontLocale(
            data.language,
            data.languageMode ?? initialLanguageMode,
            typeof navigator !== "undefined" ? navigator.language : undefined,
          ),
        );
      }
    };

    const handleBrandingUpdated = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, unknown> | undefined>).detail;
      if (detail && typeof detail === "object") {
        applyPayload(detail as Parameters<typeof applyPayload>[0]);
        return;
      }
      fetch("/api/store-branding")
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (data) applyPayload(data);
        })
        .catch(() => undefined);
    };

    window.addEventListener("orva:branding-updated", handleBrandingUpdated);
    return () => {
      active = false;
      window.removeEventListener("orva:branding-updated", handleBrandingUpdated);
    };
  }, [initialLanguageMode, initialThemeTemplate]);

  const resolvedLogoSrc = logoUrl || OFFICIAL_STORE_LOGO_URL;
  const t = STOREFRONT_DICTIONARY[activeLocale] || STOREFRONT_DICTIONARY.ar;

  if (activeThemeTemplate === "spear_cupertino") {
    const displayBrand = brandName.trim().toUpperCase() === "SPEAR DZ" ? "SPEAR.DZ" : brandName;
    return (
      <header className="w-full overflow-x-clip bg-white">
        <div className="mx-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2 text-[#515f74] text-xs">
          <Link href="/" className="flex items-center gap-1.5 font-medium text-[#1a1b1f] tracking-tight">
            <Image
              src={resolvedLogoSrc}
              alt={`${brandName} Logo`}
              width={22}
              height={22}
              sizes="22px"
              unoptimized={shouldUseUnoptimizedImage(resolvedLogoSrc)}
              className="size-5 rounded-sm object-contain"
            />
            <span className="font-bold">{displayBrand}</span>
            <span className="font-normal text-[#515f74] text-[10px] uppercase tracking-wider">Store</span>
          </Link>

          <div className="flex items-center gap-1.5 rounded-full bg-[#f4f3f8] px-2.5 py-1 font-medium text-[#1a1b1f] text-[11px]">
            <span aria-hidden="true">🇩🇿</span>
            <span>
              {activeLocale === "fr" ? "Livraison 58 Wilayas • Paiement COD" : "توصيل 69 ولاية • الدفع عند الاستلام"}
            </span>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="w-full border-b border-slate-200/90 bg-white/95 shadow-2xs backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-14 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
        <Link href="/" className="flex min-w-0 items-center gap-1.5 sm:gap-3 group focus:outline-hidden">
          <div className="size-8 sm:size-12 rounded-full flex items-center justify-center overflow-hidden shrink-0 drop-shadow-sm group-hover:scale-105 transition-transform">
            <Image
              src={resolvedLogoSrc}
              alt={`${brandName} Logo`}
              width={48}
              height={48}
              sizes="(max-width: 640px) 32px, 48px"
              unoptimized={shouldUseUnoptimizedImage(resolvedLogoSrc)}
              className="size-full object-contain"
            />
          </div>
          <div className="flex min-w-0 flex-col">
            <div className="flex items-baseline gap-1 leading-none">
              <span className="font-black text-base sm:text-2xl text-slate-900 tracking-tight">{brandName}</span>
            </div>
            <span className="truncate max-w-[132px] sm:max-w-none text-[9px] sm:text-[11px] font-bold text-slate-500 mt-0.5 tracking-normal sm:tracking-wider uppercase">
              {t.headerSlogan}
            </span>
          </div>
        </Link>

        <nav
          aria-label={t.headerNavAria}
          className="hidden lg:flex items-center gap-1 bg-slate-100/80 p-1.5 rounded-full border border-slate-200 text-xs font-bold text-slate-700"
        >
          {products.slice(0, 2).map((p, i) => {
            const Icon = NAV_ICONS[i % NAV_ICONS.length];
            return (
              <Link
                key={p.id}
                href={p.route}
                className="px-3.5 py-1.5 rounded-full hover:bg-white hover:text-amber-600 hover:shadow-2xs transition flex items-center gap-1.5 max-w-56"
              >
                <Icon className="size-3.5 shrink-0 text-amber-600" />
                <span className="truncate">{p.title}</span>
                <span className="shrink-0 font-mono text-slate-500">({formatDzd(p.priceDzd)})</span>
              </Link>
            );
          })}
          <Link
            href="/shop/"
            className="px-3.5 py-1.5 rounded-full bg-slate-900 text-white hover:bg-amber-500 hover:text-slate-950 transition flex items-center gap-1.5"
          >
            <LayoutGrid className="size-3.5" />
            <span>{t.headerAllProducts}</span>
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {activeShowSearch && (
            <form action="/shop/" method="get" className="hidden md:flex items-center">
              <div className="relative">
                <input
                  type="search"
                  name="q"
                  placeholder="ابحث عن منتج..."
                  aria-label="ابحث في منتجات المتجر"
                  className="h-9 w-44 rounded-full border border-slate-200 bg-slate-50 pr-3.5 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:outline-hidden lg:w-52"
                />
                <button
                  type="submit"
                  aria-label="بحث"
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <Search className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}
          <Link
            href="/shop/"
            className="lg:hidden inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold text-white whitespace-nowrap"
          >
            <LayoutGrid className="size-3 sm:size-3.5 shrink-0" />
            <span>{t.headerMobileProducts}</span>
          </Link>
          <PhoneBadge phone={SPEAR_CONTACT_PHONE_DISPLAY} compactOnMobile />
        </div>
      </div>
    </header>
  );
}
