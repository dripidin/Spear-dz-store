import { ShieldCheck, Truck, Wallet } from "lucide-react";
import type { Metadata } from "next";

import { ShopCatalogClient } from "@/components/storefront/shop/shop-catalog-client";
import { listPublishedProducts } from "@/lib/catalog/server";
import { publicListActiveCategories } from "@/lib/categories/server";
import { SPEAR_CANONICAL_ORIGIN } from "@/lib/seo/storefront-schema";
import { getCachedPublicSettingsSnapshot } from "@/lib/settings/server";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "كل المنتجات | متجر سبير ديزاد SPEAR DZ",
  description:
    "جميع باقات وتجهيزات التكنولوجيا والصوتيات والهواتف الذكية من سبير ديزاد (SPEAR DZ) — الدفع عند الاستلام والتوصيل إلى 69 ولاية.",
  alternates: {
    canonical: `${SPEAR_CANONICAL_ORIGIN}/shop/`,
  },
};

const PROMISES = [
  { icon: Wallet, title: "الدفع عند الاستلام", text: "لا تدفع أي شيء قبل وصول الطرد" },
  { icon: ShieldCheck, title: "المعاينة قبل الدفع", text: "افحص السلعة يداً بيد" },
  { icon: Truck, title: "توصيل لـ 69 ولاية", text: "للمنزل أو لمكتب التوصيل" },
];

export default async function ShopPage({ searchParams }: { searchParams?: Promise<{ q?: string }> }) {
  const [products, categories, settings, resolvedSearch] = await Promise.all([
    listPublishedProducts(),
    publicListActiveCategories().catch(() => []),
    getCachedPublicSettingsSnapshot(),
    searchParams ?? Promise.resolve<{ q?: string }>({}),
  ]);
  const initialQuery = typeof resolvedSearch?.q === "string" ? resolvedSearch.q.trim() : "";
  const isCupertino = settings.store.themeTemplate === "spear_cupertino";

  return (
    <div className="space-y-10 pb-20">
      <section className={isCupertino ? "border-b border-[#eeedf3] bg-white" : "border-b border-slate-200 bg-white"}>
        <div className="mx-auto max-w-7xl px-4 py-10 text-right sm:px-6 sm:py-14">
          <p className={`mb-2 font-bold text-sm ${isCupertino ? "text-[#515f74]" : "text-amber-600"}`}>
            متجر سبير ديزاد — SPEAR DZ
          </p>
          <h1 className={`font-black text-3xl sm:text-4xl ${isCupertino ? "text-[#1a1b1f]" : "text-slate-900"}`}>
            كل المنتجات
          </h1>
          <p className={`mt-2 max-w-2xl ${isCupertino ? "text-[#515f74]" : "text-slate-600"}`}>
            {products.length} منتج أصلي متوفر الآن. اختر التصنيف أو الباقة التي تناسبك واطلب في أقل من دقيقة.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {PROMISES.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className={
                  isCupertino
                    ? "flex items-center gap-3 rounded-2xl border border-[#eeedf3] bg-[#f4f3f8] p-3"
                    : "flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3"
                }
              >
                <span
                  className={
                    isCupertino
                      ? "grid size-10 shrink-0 place-items-center rounded-xl bg-black text-white"
                      : "grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700"
                  }
                >
                  <Icon className="size-5" />
                </span>
                <div>
                  <div className={`font-bold text-sm ${isCupertino ? "text-[#1a1b1f]" : "text-slate-900"}`}>
                    {title}
                  </div>
                  <div className={`text-xs ${isCupertino ? "text-[#515f74]" : "text-slate-500"}`}>{text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <ShopCatalogClient
          products={products}
          categories={categories}
          initialQuery={initialQuery}
          themeTemplate={settings.store.themeTemplate}
          spreeTheme={settings.store.spreeTheme}
        />
      </section>
    </div>
  );
}
