import { Suspense } from "react";

import type { Metadata } from "next";

import { SettingsIntegrations } from "./settings-integrations";

export const metadata: Metadata = {
  title: "الإعدادات والبوابات | سبير ديزاد SPEAR DZ",
  description: "إعدادات المتجر، قالب سبري، وبوابات الشحن والإعلانات والذكاء الاصطناعي — سبير ديزاد SPEAR DZ",
};

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 md:px-6" dir="rtl">
      <header className="pb-2">
        <h1 className="font-semibold text-2xl tracking-tight">الإعدادات</h1>
      </header>

      <Suspense fallback={<div className="py-6 text-muted-foreground text-sm">جارٍ تحميل الإعدادات...</div>}>
        <SettingsIntegrations />
      </Suspense>
    </div>
  );
}
