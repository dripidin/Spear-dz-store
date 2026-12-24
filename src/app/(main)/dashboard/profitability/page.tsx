import type { Metadata } from "next";

import { ProfitabilityWorkspace } from "./_components/profitability-workspace";

export const metadata: Metadata = {
  title: "ربحية الإعلانات | سبير ديزاد SPEAR DZ",
  description: "تحليل ربحية حملات Meta Ads مع حساب تلقائي لتكاليف الإرجاع الحقيقية من شركات الشحن وصافي الربح.",
};

export default function ProfitabilityPage() {
  return <ProfitabilityWorkspace />;
}
