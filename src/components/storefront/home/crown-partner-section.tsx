import Image from "next/image";

import { BadgeCheck, Headphones, ShieldCheck, Smartphone, Truck, Zap } from "lucide-react";

const ACTIVITIES = [
  { icon: Smartphone, label: "الهواتف الذكية والأجهزة اللوحية" },
  { icon: Headphones, label: "السماعات اللاسلكية ومكبرات الصوت" },
  { icon: Zap, label: "الشواحن السريعة والباور بانك" },
  { icon: Truck, label: "توصيل سريع والدفع عند الاستلام عبر كافة الولايات" },
];

/** Trust band before the footer: SPEAR DZ delivers curated high-tech products directly to the customer. */
export function CrownPartnerSection() {
  return (
    <section className="border-t border-slate-200" style={{ backgroundColor: "#ffffff" }} aria-labelledby="crown-partner">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2">
        <div className="order-2 space-y-5 text-right lg:order-1">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 font-bold text-sky-700 text-xs">
            <BadgeCheck className="size-3.5" /> من المستورد إلى الزبون مباشرة
          </span>
          <h2 id="crown-partner" className="font-black text-3xl text-slate-900 leading-tight sm:text-4xl">
            عروض <span className="text-sky-600">SPEAR DZ</span> الأصلية بأسعار تنافسية
          </h2>
          <p className="text-base text-slate-600 leading-relaxed">
            في متجر سبير ديزاد (SPEAR DZ) نوفر لك باقات تكنولوجية مختارة بعناية من المصدر مباشرة. هكذا تضمن جودة
            المنتج وأصالته، مع حق المعاينة قبل الدفع عند الاستلام.
          </p>
          <div className="rounded-2xl border border-slate-200 p-5">
            <div className="mb-3 flex items-center gap-2 font-bold text-slate-900 text-sm">
              <ShieldCheck className="size-4 text-sky-600" />
              SPEAR DZ (High-Tech Store) — مجالاتنا
            </div>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {ACTIVITIES.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2 text-slate-700 text-sm">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-600">
                    <Icon className="size-4" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="order-1 flex flex-col items-center gap-4 lg:order-2">
          <div className="relative aspect-[4/3] w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            <Image
              src="/images/products/pack.jpg"
              alt="SPEAR DZ High-Tech Pack"
              fill
              sizes="(max-width: 1024px) 90vw, 448px"
              className="object-cover"
            />
          </div>
          <p className="font-semibold text-slate-500 text-sm">منتجات التكنولوجيا الأصلية متوفرة في متجر سبير ديزاد SPEAR DZ</p>
        </div>
      </div>
    </section>
  );
}
