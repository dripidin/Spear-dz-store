"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import Image from "next/image";
import Link from "next/link";

import { ArrowLeft, CheckCircle2, PackageX, ShieldCheck, Truck } from "lucide-react";

import { EmbeddedCodOrderForm } from "@/components/storefront/checkout/embedded-cod-order-form";
import { CustomSpecsSection } from "@/components/storefront/pack/custom-specs-section";
import type { StorefrontCatalogPreviewItem } from "@/components/storefront/pack/storefront-cms-section";
import { VariantOfferPicker, type VariantSelectionSnapshot } from "@/components/storefront/pack/variant-offer-picker";
import type { StorefrontPack } from "@/data/storefront-packs";
import { trackMetaViewContent } from "@/lib/analytics/meta-pixel";
import { trackTikTokViewContent } from "@/lib/analytics/tiktok-pixel";
import {
  formatShippingBadgeAr,
  type ProductCustomField,
  type ProductOptionGroup,
  type ProductShippingPolicy,
  type ProductVariantOffer,
} from "@/lib/delivery/shipping-policy";
import { shouldUseUnoptimizedImage } from "@/lib/media/image-utils";
import {
  type CodFormCustomizationConfig,
  DEFAULT_COD_FORM_CONFIG,
  sanitizeCodFormConfig,
} from "@/lib/settings/storefront-theme";

export interface SpearCupertinoProductViewProps {
  packId: string;
  pack: StorefrontPack;
  showOutOfStock?: boolean;
  shippingPolicy?: ProductShippingPolicy;
  optionGroups?: ProductOptionGroup[];
  variants?: ProductVariantOffer[];
  customFields?: ProductCustomField[];
  extraImages?: string[];
  codFormConfig?: CodFormCustomizationConfig;
  related?: StorefrontPack | null;
  catalogProducts?: readonly StorefrontCatalogPreviewItem[];
  trackViewContent?: boolean;
}

function formatDzdPrice(value: number): string {
  return `${new Intl.NumberFormat("fr-DZ").format(Math.round(value))} د.ج`;
}

export function SpearCupertinoProductView({
  packId,
  pack,
  showOutOfStock = false,
  shippingPolicy,
  optionGroups = [],
  variants = [],
  customFields = [],
  extraImages = [],
  codFormConfig,
  related = null,
  catalogProducts = [],
  trackViewContent = true,
}: SpearCupertinoProductViewProps) {
  const trackedVcKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!trackViewContent) return;
    const key = `${packId}:${pack.priceDzd}`;
    if (trackedVcKeyRef.current === key) return;
    trackedVcKeyRef.current = key;
    trackTikTokViewContent({
      contentId: packId,
      contentName: pack.nameAr,
      priceDzd: pack.priceDzd,
    });
    trackMetaViewContent({
      contentId: packId,
      contentName: pack.nameAr,
      priceDzd: pack.priceDzd,
    });
  }, [trackViewContent, packId, pack.nameAr, pack.priceDzd]);

  const galleryImages = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const candidate of [pack.heroImage, ...(pack.galleryImages ?? []), ...extraImages]) {
      const clean = typeof candidate === "string" ? candidate.trim() : "";
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    }
    return list.length > 0 ? list : ["/images/last-frame-16-9.jpg"];
  }, [pack.heroImage, pack.galleryImages, extraImages]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Reset active gallery image when switching product heroImage
  useEffect(() => {
    setActiveImageIdx(0);
  }, [pack.heroImage]);

  const initialVariant = useMemo(
    () => variants.find((v) => v.isAvailable && (v.stock === null || v.stock === undefined || v.stock > 0)) ?? null,
    [variants],
  );

  const [selection, setSelection] = useState<VariantSelectionSnapshot>(() => ({
    selectedVariant: initialVariant,
    quantity: initialVariant?.quantity ?? 1,
    effectivePriceDzd: initialVariant?.priceDzd ?? pack.priceDzd,
    effectiveOriginalPriceDzd:
      initialVariant?.originalPriceDzd ?? (pack.originalPriceDzd > 0 ? pack.originalPriceDzd : null),
    variantFreeShippingOverride: Boolean(initialVariant?.freeShippingOverride),
    selectedVariantId: initialVariant?.id,
    selectedVariantLabel: initialVariant?.label,
  }));

  const handleVariantChange = useCallback((next: VariantSelectionSnapshot) => {
    setSelection(next);
  }, []);

  const activePriceDzd = selection.effectivePriceDzd;
  const activeOrigPriceDzd =
    selection.effectiveOriginalPriceDzd ?? (pack.originalPriceDzd > 0 ? pack.originalPriceDzd : null);
  const hasDiscount = activeOrigPriceDzd !== null && activeOrigPriceDzd > activePriceDzd;
  const activeSavingsDzd = hasDiscount && activeOrigPriceDzd ? activeOrigPriceDzd - activePriceDzd : pack.savingsDzd;
  const shippingBadgeAr = formatShippingBadgeAr(shippingPolicy);

  const cupertinoFormConfig = useMemo<CodFormCustomizationConfig>(() => {
    const base = sanitizeCodFormConfig(codFormConfig, DEFAULT_COD_FORM_CONFIG);
    return {
      ...base,
      accentColor: "obsidian",
      cornerRadius: "pill",
      cardStyle: "card",
      formStyle: "default",
    };
  }, [codFormConfig]);

  const formAnchorRef = useRef<HTMLDivElement | null>(null);
  const [isFormInViewport, setIsFormInViewport] = useState(false);

  useEffect(() => {
    const el = formAnchorRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsFormInViewport(entry.isIntersecting);
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleFloatingCta = () => {
    const container =
      formAnchorRef.current ?? document.getElementById("order-form-container") ?? document.getElementById("order-form");
    if (!container) return;

    const form = container.querySelector("form");
    const textInputs = form
      ? Array.from(form.querySelectorAll<HTMLInputElement>('input[type="text"], input[type="tel"]'))
      : [];
    const firstEmpty = textInputs.find((inp) => !inp.value.trim());

    if (firstEmpty || !form) {
      container.scrollIntoView({ behavior: "smooth", block: "start" });
      if (firstEmpty) {
        setTimeout(() => firstEmpty.focus(), 350);
      }
      return;
    }

    if (typeof form.requestSubmit === "function") {
      form.requestSubmit();
    } else {
      container.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const otherCatalogItems = useMemo(() => {
    return catalogProducts.filter((item) => item.slug !== pack.slug).slice(0, 3);
  }, [catalogProducts, pack.slug]);

  const activeImageSrc = galleryImages[activeImageIdx] ?? galleryImages[0] ?? "/images/last-frame-16-9.jpg";

  return (
    <div className="min-h-screen bg-white text-[#1a1b1f]" dir="rtl">
      <div className="mx-auto flex w-full max-w-xl flex-col pb-28">
        {/* 1. Cupertino Pure Showcase Stage (High-Res Image + 180deg White Gradient Merge) */}
        <section
          aria-label={pack.nameAr}
          className="relative w-full select-none overflow-hidden bg-[#f4f3f8] aspect-4/5 sm:aspect-square"
        >
          <Image
            src={activeImageSrc}
            alt={pack.heroImageAlt || pack.nameAr}
            fill
            priority
            fetchPriority="high"
            quality={82}
            sizes="(max-width: 640px) 100vw, 576px"
            unoptimized={shouldUseUnoptimizedImage(activeImageSrc)}
            className="object-cover object-top"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2/5"
            style={{
              background: "linear-gradient(rgba(255, 255, 255, 0) 15%, rgb(255, 255, 255) 92%)",
            }}
          />

          {showOutOfStock && (
            <div className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/85 px-3 py-1.5 font-bold text-white text-xs backdrop-blur-xs">
              <PackageX className="size-3.5" />
              <span>نفدت الكمية مؤقتاً</span>
            </div>
          )}

          {galleryImages.length > 1 && (
            <div className="absolute inset-x-0 bottom-3 z-20 flex items-center justify-center gap-1.5 px-4">
              {galleryImages.slice(0, 6).map((imgUrl, idx) => (
                <button
                  key={imgUrl}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`عرض الصورة ${idx + 1}`}
                  className={`relative size-11 cursor-pointer overflow-hidden rounded-xl border transition-all ${
                    idx === activeImageIdx
                      ? "scale-105 border-2 border-black bg-white shadow-sm"
                      : "border-[#e3e2e7] bg-white/80 opacity-80 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={imgUrl}
                    alt={`${pack.nameAr} - ${idx + 1}`}
                    fill
                    sizes="44px"
                    unoptimized={shouldUseUnoptimizedImage(imgUrl)}
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 2. Cupertino Title, Price & Value Summary */}
        <section className="relative z-10 space-y-3 px-4 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            {pack.badgeAr && (
              <span className="inline-flex items-center rounded-full bg-[#f4f3f8] px-3 py-1 font-bold text-[#1a1b1f] text-[11px]">
                {pack.badgeAr}
              </span>
            )}
            {shippingBadgeAr && !showOutOfStock && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-bold text-[11px] text-emerald-800">
                <Truck className="size-3" />
                <span>{shippingBadgeAr}</span>
              </span>
            )}
          </div>

          {cupertinoFormConfig.showHeadline !== false && (
            <div className="space-y-1.5">
              <h1 className="font-black text-2xl text-[#1a1b1f] tracking-tight leading-snug sm:text-[28px]">
                {pack.nameAr}
              </h1>
              {pack.subtitleAr && (
                <p className="text-[#515f74] text-xs leading-relaxed sm:text-sm">{pack.subtitleAr}</p>
              )}
            </div>
          )}

          {cupertinoFormConfig.showPriceNow !== false && (
            <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-2xl bg-[#f4f3f8] px-4 py-3">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="font-black font-mono text-2xl text-black tracking-tight sm:text-3xl">
                  {formatDzdPrice(activePriceDzd)}
                </span>
                {cupertinoFormConfig.showPriceBefore !== false && hasDiscount && activeOrigPriceDzd && (
                  <span className="font-mono text-[#76777b] text-sm line-through">
                    {formatDzdPrice(activeOrigPriceDzd)}
                  </span>
                )}
              </div>
              {hasDiscount && activeSavingsDzd > 0 && (
                <span className="rounded-full bg-black px-2.5 py-1 font-bold font-mono text-[11px] text-white">
                  وفّر {formatDzdPrice(activeSavingsDzd)}
                </span>
              )}
            </div>
          )}
        </section>

        {/* 3. Dynamic Variant / Offer Picker (if configured on product) */}
        {(variants.length > 0 || optionGroups.length > 0) && (
          <section className="px-4 pt-4">
            <VariantOfferPicker
              basePriceDzd={pack.priceDzd}
              originalPriceDzd={pack.originalPriceDzd > 0 ? pack.originalPriceDzd : null}
              shippingPolicy={shippingPolicy}
              optionGroups={optionGroups}
              variants={variants}
              onChange={handleVariantChange}
            />
          </section>
        )}

        {/* 4. Cupertino Single-Page COD Order Form */}
        {cupertinoFormConfig.showOrderForm !== false && !showOutOfStock && (
          <section ref={formAnchorRef} id="order-form-container" className="px-4 pt-4">
            <EmbeddedCodOrderForm
              packId={packId}
              lockedPackId={packId}
              productName={pack.nameAr}
              productPrice={activePriceDzd}
              originalPrice={activeOrigPriceDzd ?? pack.originalPriceDzd}
              savings={activeSavingsDzd}
              codFormConfig={cupertinoFormConfig}
              shippingPolicy={shippingPolicy}
              quantity={selection.quantity}
              selectedVariantId={selection.selectedVariantId}
              selectedVariantLabel={selection.selectedVariantLabel}
              variantFreeShippingOverride={selection.variantFreeShippingOverride}
            />
          </section>
        )}

        {/* 5. Cupertino Pack Highlights & Box Contents */}
        {(pack.highlightsAr.length > 0 || pack.boxItems.length > 0) && (
          <section className="space-y-3 px-4 pt-8">
            <h2 className="font-bold text-[#1a1b1f] text-base">محتويات ومميزات العرض</h2>

            {pack.boxItems.length > 0 ? (
              <div className="space-y-2">
                {pack.boxItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-[#eeedf3] bg-[#f4f3f8]/70 px-4 py-3"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-[#1a1b1f] text-xs sm:text-sm">{item.name}</div>
                      {item.desc && <p className="text-[#515f74] text-[11px] leading-relaxed">{item.desc}</p>}
                    </div>
                    {item.tag && (
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 font-semibold text-[#1a1b1f] text-[10px] shadow-2xs">
                        {item.tag}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <ul className="space-y-2 rounded-2xl border border-[#eeedf3] bg-[#f4f3f8]/70 p-4 text-xs text-[#1a1b1f]">
                {pack.highlightsAr.map((h) => (
                  <li key={h} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-black" />
                    <span className="leading-relaxed">{h}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* 6. Custom Product Specifications (if configured) */}
        {customFields.length > 0 && (
          <div className="pt-6">
            <CustomSpecsSection fields={customFields} productName={pack.nameAr} />
          </div>
        )}

        {/* 7. Cupertino Trust & Reassurance Strip */}
        <section className="px-4 pt-6">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#f4f3f8] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#1a1b1f]">
                <Truck className="size-4 shrink-0 text-black" />
                <span>توصيل سريع 58 ولاية</span>
              </div>
              <p className="mt-1 text-[#515f74] text-[11px] leading-relaxed">
                للمنزل أو مكتب التوصيل مع متابعة فورية للطرد.
              </p>
            </div>
            <div className="rounded-2xl bg-[#f4f3f8] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#1a1b1f]">
                <ShieldCheck className="size-4 shrink-0 text-black" />
                <span>الدفع عند الاستلام</span>
              </div>
              <p className="mt-1 text-[#515f74] text-[11px] leading-relaxed">
                ادفع نقداً بعد استلام ومعاينة طلبيتك بكل أمان.
              </p>
            </div>
          </div>
        </section>

        {/* 8. Discrete Other Store Offers (No top bundle switcher bar) */}
        {otherCatalogItems.length > 0 ? (
          <section className="space-y-3 px-4 pt-8">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-[#1a1b1f] text-sm">عروض أخرى من SPEAR DZ</h2>
              <Link
                href="/shop/"
                className="inline-flex items-center gap-1 font-semibold text-[#515f74] text-xs hover:text-black"
              >
                <span>كل المنتجات</span>
                <ArrowLeft className="size-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {otherCatalogItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.route}
                  className="group flex items-center gap-3 rounded-2xl border border-[#eeedf3] bg-white p-2.5 transition hover:border-black/30 hover:bg-[#f4f3f8]/50"
                >
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-[#f4f3f8]">
                    {item.heroImage && (
                      <Image
                        src={item.heroImage}
                        alt={item.title}
                        fill
                        sizes="64px"
                        unoptimized={shouldUseUnoptimizedImage(item.heroImage)}
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="truncate font-bold text-[#1a1b1f] text-xs group-hover:text-black">{item.title}</div>
                    <div className="font-black font-mono text-black text-xs">{formatDzdPrice(item.priceDzd)}</div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : related ? (
          <section className="space-y-3 px-4 pt-8">
            <h2 className="font-bold text-[#1a1b1f] text-sm">قد يعجبك أيضاً</h2>
            <Link
              href={related.route}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#eeedf3] bg-[#f4f3f8]/60 p-3.5 transition hover:border-black/30"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="truncate font-bold text-[#1a1b1f] text-xs sm:text-sm">{related.nameAr}</div>
                <div className="font-black font-mono text-black text-xs">{formatDzdPrice(related.priceDzd)}</div>
              </div>
              <span className="shrink-0 rounded-full bg-black px-3.5 py-1.5 font-bold text-[11px] text-white">
                عرض التفاصيل
              </span>
            </Link>
          </section>
        ) : null}
      </div>

      {/* 9. Floating Bottom Cupertino Glass Bar with Pure Black Pill CTA */}
      {!showOutOfStock && cupertinoFormConfig.showOrderForm !== false && (
        <aside
          aria-label={`شريط الطلب السريع لـ ${pack.nameAr}`}
          aria-hidden={isFormInViewport}
          className={`fixed inset-x-0 bottom-0 z-30 flex flex-col items-center bg-gradient-to-t from-white via-white/95 to-transparent px-4 pt-2 pb-3 backdrop-blur-md transition-all duration-300 ${
            isFormInViewport
              ? "pointer-events-none translate-y-full opacity-0"
              : "pointer-events-auto translate-y-0 opacity-100"
          }`}
        >
          <div className="flex w-full max-w-xl flex-col gap-1.5">
            <div className="flex items-center justify-between px-2 text-[#515f74] text-[11px]">
              <span className="truncate font-medium">{pack.nameAr}</span>
              <span className="shrink-0 whitespace-nowrap font-bold font-mono text-[#1a1b1f]">
                {formatDzdPrice(activePriceDzd)}
              </span>
            </div>
            <button
              type="button"
              tabIndex={isFormInViewport ? -1 : 0}
              onClick={handleFloatingCta}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-black font-bold text-sm text-white shadow-sm transition-all duration-150 hover:bg-neutral-800 active:scale-[0.98]"
            >
              <span>اطلب الآن (الدفع عند الاستلام)</span>
              <ArrowLeft className="size-4" />
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
