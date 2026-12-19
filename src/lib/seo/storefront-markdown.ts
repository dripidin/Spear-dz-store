import {
  SPEAR_CANONICAL_ORIGIN,
  SPEAR_CONTACT_EMAIL,
  SPEAR_CONTACT_PHONE,
  SPEAR_CONTACT_PHONE_DISPLAY,
  SPEAR_WHATSAPP_URL,
} from "./storefront-schema";

export const STOREFRONT_LINK_HEADER = [
  '</llms.txt>; rel="llms-txt"; type="text/plain"',
  '</>; rel="alternate"; type="text/markdown"',
  '</.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"',
].join(", ");

function normalizeStorePath(pathname: string): string {
  const clean = pathname.replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}

export function isMarkdownNegotiablePath(pathname: string): boolean {
  const normalized = normalizeStorePath(pathname);
  if (
    normalized === "/" ||
    normalized === "/shop" ||
    normalized === "/about" ||
    normalized === "/contact" ||
    normalized === "/terms" ||
    normalized === "/pack1" ||
    normalized === "/pack2" ||
    normalized === "/pack3" ||
    normalized.startsWith("/p/")
  ) {
    return true;
  }
  return false;
}

export function renderStorefrontMarkdown(pathname: string): string {
  const normalized = normalizeStorePath(pathname);

  if (normalized === "/shop") {
    return `# كل المنتجات — SPEAR DZ | سبير ديزاد

> كتالوج متجر سبير ديزاد الرسمي لتجهيزات التكنولوجيا والصوتيات والهواتف الذكية. الدفع عند الاستلام مع حق المعاينة قبل الدفع والتوصيل إلى 69 ولاية جزائرية.

Canonical URL: ${SPEAR_CANONICAL_ORIGIN}/shop/

## الباقات المتوفرة

- [عرض النخبة 5 في 1 (PACK HIGH-TECH 5 EN 1)](${SPEAR_CANONICAL_ORIGIN}/pack1/) — 20,400 د.ج
- [عرض الصوت والطاقة 4 في 1 (PACK SOUND & POWER)](${SPEAR_CANONICAL_ORIGIN}/pack2/) — 6,600 د.ج
- [مكبر صوت بلوتوث BS-232A + ميكروفون كاريوكي](${SPEAR_CANONICAL_ORIGIN}/pack3/) — 5,600 د.ج

## التواصل والسياسات

- من نحن: ${SPEAR_CANONICAL_ORIGIN}/about/
- اتصل بنا: ${SPEAR_CANONICAL_ORIGIN}/contact/
- الشروط والأحكام: ${SPEAR_CANONICAL_ORIGIN}/terms/
- الهاتف: tel:${SPEAR_CONTACT_PHONE}
- البريد الإلكتروني: mailto:${SPEAR_CONTACT_EMAIL}
`;
  }

  if (normalized === "/about") {
    return `# من نحن — SPEAR DZ | سبير ديزاد

Canonical URL: ${SPEAR_CANONICAL_ORIGIN}/about/

متجر سبير ديزاد (SPEAR DZ) هو متجر إلكتروني جزائري متخصص في تجهيزات التكنولوجيا والصوتيات والهواتف الذكية الأصلية.

## التزاماتنا الأساسية

- منتجات أصلية مباشرة بدون وسطاء.
- **الدفع عند الاستلام (Cash on Delivery)** عبر كافة 69 ولاية جزائرية.
- **حق المعاينة قبل الدفع:** يفتح الزبون الطرد ويتحقق من المنتجات قبل الدفع للموزع.
- توصيل سريع خلال 24 إلى 48 ساعة لولايات الشمال والهضاب، ومن 48 إلى 72 ساعة للجنوب.
- ضمان الاستبدال الفوري في حالة وجود أي خلل مصنعي عند الاستلام.

## الروابط والتواصل

- الرئيسية: ${SPEAR_CANONICAL_ORIGIN}/
- كل المنتجات: ${SPEAR_CANONICAL_ORIGIN}/shop/
- اتصل بنا: ${SPEAR_CANONICAL_ORIGIN}/contact/
- الشروط والأحكام: ${SPEAR_CANONICAL_ORIGIN}/terms/
- الهاتف: tel:${SPEAR_CONTACT_PHONE}
- البريد الإلكتروني: mailto:${SPEAR_CONTACT_EMAIL}
`;
  }

  if (normalized === "/contact") {
    return `# اتصل بنا — خدمة زبائن SPEAR DZ | سبير ديزاد

Canonical URL: ${SPEAR_CANONICAL_ORIGIN}/contact/

- **الهاتف المباشر:** [${SPEAR_CONTACT_PHONE_DISPLAY}](tel:${SPEAR_CONTACT_PHONE})
- **البريد الإلكتروني:** [${SPEAR_CONTACT_EMAIL}](mailto:${SPEAR_CONTACT_EMAIL})
- **واتساب الأعمال:** ${SPEAR_WHATSAPP_URL}
- **المنطقة والتغطية:** الجزائر العاصمة — التوصيل والتأكيد الهاتفي متاحان لجميع 69 ولاية في الجزائر.

## ساعات الخدمة
- السبت إلى الخميس: 08:30 صباحاً — 20:00 مساءً (توقيت الجزائر Africa/Algiers UTC+1).
`;
  }

  if (normalized === "/terms") {
    return `# الشروط والأحكام وسياسة الاستبدال والخصوصية — SPEAR DZ | سبير ديزاد

Canonical URL: ${SPEAR_CANONICAL_ORIGIN}/terms/

1. **الطلب والدفع عند الاستلام:** جميع الأسعار بالدينار الجزائري (DZD) ويتم الدفع نقداً للموزع بعد معاينة الطرد.
2. **حق المعاينة قبل الدفع:** يحق للزبون فتح الطرد والتحقق من سلامة المنتجات ومطابقتها للمحتوى المعلن قبل الدفع.
3. **سياسة الاستبدال:** في حال وجود أي عيب مصنعي أو نقص عند الاستلام، يتم استبدال المنتج دون تكاليف إضافية.
4. **الخصوصية وحماية البيانات:** تُستخدم معلومات الزبون (الاسم، الهاتف، الولاية، البلدية) حصراً لتأكيد الطلبية وشحنها ولا تُباع لأي جهة خارجية.

- البريد القانوني: mailto:${SPEAR_CONTACT_EMAIL}
- هاتف خدمة الزبائن: tel:${SPEAR_CONTACT_PHONE}
`;
  }

  return `# سبير ديزاد | SPEAR DZ — تجهيزات التكنولوجيا والصوتيات والهواتف الذكية

> المتجر الجزائري المتخصص في تجهيزات التكنولوجيا والصوتيات والهواتف الذكية والباقات الذكية الأصلية. الدفع عند الاستلام مع حق المعاينة والتوصيل إلى 69 ولاية.

- **Canonical:** ${SPEAR_CANONICAL_ORIGIN}/
- **llms.txt:** ${SPEAR_CANONICAL_ORIGIN}/llms.txt
- **MCP Server Card:** ${SPEAR_CANONICAL_ORIGIN}/.well-known/mcp/server-card.json
- **Sitemap XML:** ${SPEAR_CANONICAL_ORIGIN}/sitemap.xml

## الباقات والمنتجات الرئيسية

- [كل المنتجات (Shop Catalog)](${SPEAR_CANONICAL_ORIGIN}/shop/)
- [عرض النخبة 5 في 1 (PACK HIGH-TECH 5 EN 1)](${SPEAR_CANONICAL_ORIGIN}/pack1/)
- [عرض الصوت والطاقة 4 في 1 (PACK SOUND & POWER)](${SPEAR_CANONICAL_ORIGIN}/pack2/)
- [مكبر صوت بلوتوث BS-232A + ميكروفون كاريوكي](${SPEAR_CANONICAL_ORIGIN}/pack3/)

## ضمانات الشراء من سبير ديزاد (SPEAR DZ)

1. **حق المعاينة قبل الدفع:** افحص المنتجات يداً بيد قبل دفع أي مبلغ للموزع.
2. **توصيل لـ 69 ولاية:** للمنزل أو لمكتب التوصيل (Stop Desk) خلال 24–48 ساعة للشمال والهضاب، و48–72 ساعة للجنوب.
3. **حق الاستبدال:** استبدال فوري في حال أي نقص أو خلل مصنعي عند الاستلام.
4. **جودة مضمونة من المصدر:** تجهيزات تكنولوجيا وصوتيات وهواتف ذكية أصلية دون وسطاء.

## الأسئلة الشائعة (FAQ)

- **هل يمكنني فتح الطرد وفحصه قبل أن أدفع؟** نعم، نعتمد سياسة المعاينة قبل الدفع في جميع الولايات.
- **كم يستغرق وصول الطرد؟** 24–48 ساعة للشمال والهضاب، و48–72 ساعة للجنوب.
- **كيف يتم تأكيد الطلبية؟** عبر مكالمة هاتفية مباشرة من فريق خدمة العملاء فور تسجيل الطلب.
- **هل المنتجات أصلية؟** نعم، جميع المنتجات والباقات المعروضة في متجر سبير ديزاد (SPEAR DZ) أصلية ومطابقة للمواصفات الفنية المذكورة.

## الصفحات التعريفية والقانونية ووسائل الاتصال

- [من نحن (About Us)](${SPEAR_CANONICAL_ORIGIN}/about/)
- [اتصل بنا (Contact Us)](${SPEAR_CANONICAL_ORIGIN}/contact/)
- [الشروط والأحكام وسياسة الخصوصية (Terms & Conditions)](${SPEAR_CANONICAL_ORIGIN}/terms/)
- الهاتف: [${SPEAR_CONTACT_PHONE_DISPLAY}](tel:${SPEAR_CONTACT_PHONE})
- البريد الإلكتروني: [${SPEAR_CONTACT_EMAIL}](mailto:${SPEAR_CONTACT_EMAIL})
- واتساب: ${SPEAR_WHATSAPP_URL}
`;
}
