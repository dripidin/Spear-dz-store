import Image from "next/image";
import Link from "next/link";

import { ArrowLeft, CheckCircle2, PackageX, Star, Truck } from "lucide-react";

import { resolveAccentPalette } from "@/components/storefront/catalog/spree-theme-primitives";
import { formatDzd, type StoreProduct } from "@/lib/catalog/types";
import { formatShippingBadgeAr } from "@/lib/delivery/shipping-policy";
import { shouldUseUnoptimizedImage } from "@/lib/media/image-utils";
import {
  DEFAULT_SPREE_THEME_CONFIG,
  type StorefrontSpreeThemeConfig,
  type StoreThemeTemplateId,
} from "@/lib/settings/storefront-theme";

export function ProductCard({
  product,
  priority = false,
  themeTemplate = "spear_cupertino",
  spreeTheme,
}: {
  product: StoreProduct;
  priority?: boolean;
  themeTemplate?: StoreThemeTemplateId;
  spreeTheme?: StorefrontSpreeThemeConfig;
}) {
  const { landing } = product;
  const outOfStock = product.showOutOfStock;
  const hasDiscount = landing.originalPriceDzd > landing.priceDzd;
  const discountPct = hasDiscount ? Math.round((landing.savingsDzd / landing.originalPriceDzd) * 100) : 0;
  const shippingBadgeAr = formatShippingBadgeAr(product.shippingPolicy);
  const cfg = spreeTheme ?? DEFAULT_SPREE_THEME_CONFIG;
  const accent = resolveAccentPalette(cfg.accentPreset);
  const isSpree = themeTemplate === "ecodrip_simple";
  const isCupertino = themeTemplate === "spear_cupertino";

  let imageAspectClass = "aspect-4/3";
  if (isSpree) {
    imageAspectClass = cfg.cardAspectRatio === "portrait" ? "aspect-4/5" : "aspect-square";
  } else if (isCupertino) {
    imageAspectClass = "aspect-square";
  }

  return (
    <Link
      href={product.route}
      className={`group flex flex-col overflow-hidden border bg-white shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 ${
        isCupertino
          ? "rounded-3xl border-[#eeedf3] hover:border-black/30 focus-visible:outline-black"
          : isSpree
            ? "rounded-2xl border-slate-200 hover:border-slate-400 focus-visible:outline-amber-500"
            : "rounded-3xl border-slate-200 hover:border-amber-400 focus-visible:outline-amber-500"
      }`}
    >
      <div className={`relative ${imageAspectClass} overflow-hidden ${isCupertino ? "bg-[#f4f3f8]" : "bg-slate-50"}`}>
        <Image
          src={landing.heroImage}
          alt={product.title}
          fill
          priority={priority}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
          unoptimized={shouldUseUnoptimizedImage(landing.heroImage)}
          className={`transition-transform duration-300 group-hover:scale-105 ${
            isCupertino ? "object-cover" : "object-contain p-4"
          }`}
        />
        <span
          className={`absolute top-3 right-3 rounded-full px-3 py-1 text-[11px] font-bold shadow-2xs ${
            isCupertino ? "bg-white/95 text-[#1a1b1f]" : "bg-amber-600 text-white"
          }`}
        >
          {landing.badgeAr}
        </span>
        {hasDiscount && cfg.showSaleBadge && (
          <span className="absolute top-3 left-3 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-black text-white shadow-xs">
            -{discountPct}%
          </span>
        )}
        {shippingBadgeAr && cfg.showFreeShippingBadge && !outOfStock && (
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-1 font-bold text-[10px] text-white shadow-xs">
            <Truck className="size-3 shrink-0" aria-hidden="true" />
            <span>{shippingBadgeAr}</span>
          </span>
        )}
        {outOfStock && (
          <span className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-1.5 rounded-xl bg-slate-900/85 py-1.5 text-xs font-bold text-white">
            <PackageX className="size-3.5" /> نفدت الكمية مؤقتاً
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5 text-right">
        {landing.reviewsCount > 0 && (
          <div className="flex items-center gap-1 text-xs text-slate-500">
            <Star className="size-3.5 fill-amber-500 text-amber-500" />
            <span className="font-bold text-slate-900">{landing.rating}</span>
            <span>({landing.reviewsCount} تقييم)</span>
          </div>
        )}
        <h3
          className={`font-black text-lg leading-snug ${
            isCupertino ? "text-[#1a1b1f] group-hover:text-black" : "text-slate-900 group-hover:text-amber-700"
          }`}
        >
          {product.title}
        </h3>
        {landing.subtitleAr && (
          <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">{landing.subtitleAr}</p>
        )}

        {landing.highlightsAr.length > 0 && (
          <ul className="space-y-1.5 text-xs text-slate-700">
            {landing.highlightsAr.slice(0, 3).map((h) => (
              <li key={h} className="flex items-start gap-1.5">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                <span className="line-clamp-1">{h}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-slate-100 pt-4">
          <div className="min-w-0">
            <div
              className={`font-mono font-black text-xl sm:text-2xl ${
                isCupertino ? "text-black" : isSpree ? accent.textAccent : "text-amber-600"
              }`}
            >
              {formatDzd(landing.priceDzd)}
            </div>
            {hasDiscount && (
              <div className="font-mono text-xs text-slate-400 line-through">{formatDzd(landing.originalPriceDzd)}</div>
            )}
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs font-bold transition ${
              isCupertino
                ? "rounded-full bg-black text-white group-hover:bg-neutral-800"
                : isSpree
                  ? `rounded-xl ${accent.primaryBtn}`
                  : "rounded-xl bg-slate-900 text-white group-hover:bg-amber-500 group-hover:text-slate-950"
            }`}
          >
            اطلب الآن
            <ArrowLeft className="size-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({
  products,
  themeTemplate = "spear_cupertino",
  spreeTheme,
}: {
  products: StoreProduct[];
  themeTemplate?: StoreThemeTemplateId;
  spreeTheme?: StorefrontSpreeThemeConfig;
}) {
  if (products.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
        لا توجد منتجات متاحة حالياً، عد قريباً.
      </div>
    );
  }
  const desktopColsClass =
    themeTemplate === "ecodrip_simple" && spreeTheme?.gridColumnsDesktop === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3";
  return (
    <div className={`grid grid-cols-1 gap-6 sm:grid-cols-2 ${desktopColsClass}`}>
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < 3} themeTemplate={themeTemplate} spreeTheme={spreeTheme} />
      ))}
    </div>
  );
}
