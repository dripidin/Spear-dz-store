import type { StoreProduct } from "@/lib/catalog/types";

export const SPEAR_CANONICAL_ORIGIN = (
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.APP_URL ||
  "https://speardz.vercel.app"
).replace(/\/+$/, "");
export const SPEAR_CONTACT_PHONE = "+213784443486";
export const SPEAR_CONTACT_PHONE_DISPLAY = "0784 44 34 86";
export const SPEAR_CONTACT_EMAIL = "contact@spear-dz.com";
export const SPEAR_WHATSAPP_URL = "https://wa.me/213784443486";

/** Converts an Algerian display/local support number to an E.164 `tel:` target. */
export function formatSupportTelTarget(rawPhone?: string | null): string {
  const digits = String(rawPhone ?? "").replace(/[^\d+]/g, "");
  if (!digits) return SPEAR_CONTACT_PHONE;
  if (digits.startsWith("+213")) return digits;
  if (digits.startsWith("00213")) return `+${digits.slice(2)}`;
  if (/^0[567]\d{8}$/.test(digits)) return `+213${digits.slice(1)}`;
  if (/^213[567]\d{8}$/.test(digits)) return `+${digits}`;
  return digits;
}

export const ORVA_CANONICAL_ORIGIN = SPEAR_CANONICAL_ORIGIN;
export const ORVA_CONTACT_PHONE = SPEAR_CONTACT_PHONE;
export const ORVA_CONTACT_PHONE_DISPLAY = SPEAR_CONTACT_PHONE_DISPLAY;
export const ORVA_CONTACT_EMAIL = SPEAR_CONTACT_EMAIL;
export const ORVA_WHATSAPP_URL = SPEAR_WHATSAPP_URL;

const HOMEPAGE_FAQS = [
  {
    question: "هل يمكنني فتح الطرد وفحصه قبل أن أدفع؟",
    answer:
      "نعم، بكل تأكيد! نحن نعتمد سياسة المعاينة قبل الدفع. يحق لك فتح الطرد والتأكد من مطابقة جميع المنتجات المذكورة في العرض قبل تسليم أي سنتيم للموزع.",
  },
  {
    question: "كم يستغرق وصول الطرد إلى ولايتي؟",
    answer:
      "يصل الطرد عادةً خلال 24 إلى 48 ساعة لكافة ولايات الشمال والهضاب، ومن 48 إلى 72 ساعة كأقصى تقدير للولايات الجنوبية.",
  },
  {
    question: "كيف يتم تأكيد طلبيتي بعد التسجيل في الموقع؟",
    answer:
      "بمجرد إرسال الإستمارة، يتصل بك أحد مسؤولي خدمة العملاء عبر رقمك المسجل لتأكيد العنوان واختيار طريقة التوصيل (إلى المنزل أو مكتب التوصيل).",
  },
  {
    question: "هل المنتجات أصلية ومضمونة؟",
    answer:
      "نعم، جميع المنتجات والباقات المعروضة في متجر سبير ديزاد (SPEAR DZ) أصلية ومطابقة للمواصفات الفنية المذكورة.",
  },
] as const;

/**
 * Builds rich multi-type Schema.org JSON-LD (@graph) describing SPEAR DZ:
 * Organization, LocalBusiness, Store, WebSite, WebPage, ItemList/Product/Offer, and FAQPage.
 */
export function buildStorefrontHomeJsonLd(products: StoreProduct[]) {
  const organizationId = `${SPEAR_CANONICAL_ORIGIN}/#organization`;
  const websiteId = `${SPEAR_CANONICAL_ORIGIN}/#website`;
  const webpageId = `${SPEAR_CANONICAL_ORIGIN}/#webpage`;

  const productListItems = products.map((product, index) => {
    const productUrl = `${SPEAR_CANONICAL_ORIGIN}${product.route}`;
    const imageUrl = product.landing.heroImage.startsWith("http")
      ? product.landing.heroImage
      : `${SPEAR_CANONICAL_ORIGIN}${product.landing.heroImage}`;

    return {
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Product",
        "@id": `${productUrl}#product`,
        name: product.title,
        description: product.description || product.subtitle || product.landing.seo.description,
        sku: product.sku || product.packId,
        image: imageUrl,
        url: productUrl,
        brand: {
          "@type": "Brand",
          name: "SPEAR DZ",
        },
        offers: {
          "@type": "Offer",
          priceCurrency: "DZD",
          price: String(product.priceDzd),
          availability:
            product.showOutOfStock || product.stockQuantity <= 0
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
          url: productUrl,
          seller: {
            "@id": organizationId,
          },
        },
      },
    };
  });

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "LocalBusiness", "Store"],
        "@id": organizationId,
        name: "SPEAR DZ | سبير ديزاد",
        alternateName: "SPEAR DZ — متجر التكنولوجيا الفاخرة",
        url: `${SPEAR_CANONICAL_ORIGIN}/`,
        logo: {
          "@type": "ImageObject",
          url: `${SPEAR_CANONICAL_ORIGIN}/favicon.png`,
        },
        image: `${SPEAR_CANONICAL_ORIGIN}/favicon.png`,
        description:
          "سبير ديزاد (SPEAR DZ) — أحدث عروض التكنولوجيا والباقات الذكية في الجزائر مع الضمان، حق المعاينة قبل الدفع، والتوصيل عند الاستلام عبر كافة الولايات.",
        telephone: SPEAR_CONTACT_PHONE,
        email: SPEAR_CONTACT_EMAIL,
        priceRange: "5600 DZD - 20400 DZD",
        currenciesAccepted: "DZD",
        paymentAccepted: "Cash on Delivery",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Algiers",
          addressRegion: "Algiers",
          addressCountry: "DZ",
        },
        areaServed: {
          "@type": "Country",
          name: "Algeria",
        },
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer service",
            telephone: SPEAR_CONTACT_PHONE,
            email: SPEAR_CONTACT_EMAIL,
            areaServed: "DZ",
            availableLanguage: ["ar", "fr", "en"],
          },
        ],
        sameAs: [SPEAR_WHATSAPP_URL, `${SPEAR_CANONICAL_ORIGIN}/`],
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: `${SPEAR_CANONICAL_ORIGIN}/`,
        name: "SPEAR DZ | سبير ديزاد",
        inLanguage: ["ar-DZ", "fr-DZ"],
        publisher: {
          "@id": organizationId,
        },
        potentialAction: {
          "@type": "SearchAction",
          target: `${SPEAR_CANONICAL_ORIGIN}/shop/?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "WebPage",
        "@id": webpageId,
        url: `${SPEAR_CANONICAL_ORIGIN}/`,
        name: "سبير ديزاد | SPEAR DZ — متجر التكنولوجيا الفاخرة",
        isPartOf: {
          "@id": websiteId,
        },
        about: {
          "@id": organizationId,
        },
        primaryImageOfPage: `${SPEAR_CANONICAL_ORIGIN}/favicon.png`,
      },
      {
        "@type": "ItemList",
        "@id": `${SPEAR_CANONICAL_ORIGIN}/#catalog`,
        name: "باقات وعروض سبير ديزاد SPEAR DZ",
        numberOfItems: productListItems.length,
        itemListElement: productListItems,
      },
      {
        "@type": "FAQPage",
        "@id": `${SPEAR_CANONICAL_ORIGIN}/#faq`,
        mainEntity: HOMEPAGE_FAQS.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };
}

/**
 * Builds rich Product + Offer + BreadcrumbList Schema.org JSON-LD for individual product landing pages.
 */
export function buildProductPageJsonLd(product: StoreProduct) {
  const organizationId = `${SPEAR_CANONICAL_ORIGIN}/#organization`;
  const productUrl = `${SPEAR_CANONICAL_ORIGIN}${product.route}`;
  const rawImage = product.landing.heroImage;
  const imageUrl = rawImage.startsWith("http") ? rawImage : `${SPEAR_CANONICAL_ORIGIN}${rawImage}`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "الرئيسية",
            item: `${SPEAR_CANONICAL_ORIGIN}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "كل المنتجات",
            item: `${SPEAR_CANONICAL_ORIGIN}/shop/`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: product.title,
            item: productUrl,
          },
        ],
      },
      {
        "@type": "Product",
        "@id": `${productUrl}#product`,
        name: product.title,
        description: product.landing.seo.description || product.description || product.subtitle,
        sku: product.sku || product.packId,
        image: imageUrl,
        url: productUrl,
        brand: {
          "@type": "Brand",
          name: "SPEAR DZ",
        },
        offers: {
          "@type": "Offer",
          priceCurrency: "DZD",
          price: String(product.priceDzd),
          availability:
            product.showOutOfStock || product.stockQuantity <= 0
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
          url: productUrl,
          seller: {
            "@id": organizationId,
          },
        },
        ...(product.landing.reviewsCount > 0
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: String(product.landing.rating),
                reviewCount: String(product.landing.reviewsCount),
              },
            }
          : {}),
      },
    ],
  };
}
