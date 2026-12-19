import type {
  ProductCustomField,
  ProductOptionGroup,
  ProductShippingPolicy,
  ProductVariantOffer,
} from "@/lib/delivery/shipping-policy";

/**
 * SPEAR DZ Storefront Packs Data Model
 * Authoritative typed metadata for Pack 1, Pack 2, and Pack 3
 */

export interface PackBoxItem {
  id: number;
  name: string;
  tag: string;
  desc: string;
  iconName:
    | "Gauge"
    | "Wrench"
    | "RotateCcw"
    | "Hammer"
    | "Zap"
    | "ShieldCheck"
    | "Flame"
    | "Sliders"
    | "ShieldAlert"
    | "HardHat";
  features?: string[];
}

export interface StorefrontPack {
  /** Order/catalog id: "PACK1".."PACK3" or the uppercased slug of an admin product. */
  id: string;
  slug: string;
  route: string;
  nameAr: string;
  nameFr: string;
  subtitleAr: string;
  badgeAr: string;
  badgeColor: string;
  priceDzd: number;
  alternatePriceDzd?: number;
  originalPriceDzd: number;
  savingsDzd: number;
  rating: number;
  reviewsCount: number;
  heroImage: string;
  allProductsImage: string;
  galleryImages?: string[];
  heroImageAlt: string;
  descriptionAr: string;
  highlightsAr: string[];
  boxItems: PackBoxItem[];
  shippingPolicy?: ProductShippingPolicy;
  optionGroups?: ProductOptionGroup[];
  variants?: ProductVariantOffer[];
  customFields?: ProductCustomField[];
  crossSellTargetId: string;
  crossSellHeading: string;
  crossSellSubtitle: string;
  crossSellCtaText: string;
  seo: {
    title: string;
    description: string;
    keywords: string[];
  };
}

export type StorefrontPackKey = "PACK1" | "PACK2" | "PACK3";

export const STOREFRONT_PACKS: Record<StorefrontPackKey, StorefrontPack> = {
  PACK1: {
    id: "PACK1",
    slug: "pack_hightech_5in1",
    route: "/pack1",
    nameAr: "عرض النخبة 5 في 1 (PACK HIGH-TECH 5 EN 1)",
    nameFr: "PACK HIGH-TECH 5 EN 1 (Offre Élite)",
    subtitleAr: "هاتف Buzz Prime+ 7 مع سماعات P9 وباور بانك HOCO 10,000mAh وشاحن 25W وكابل 3 في 1",
    badgeAr: "العرض الأكثر طلباً • كمية محدودة",
    badgeColor: "bg-sky-600",
    priceDzd: 20400,
    originalPriceDzd: 24900,
    savingsDzd: 4500,
    rating: 4.9,
    reviewsCount: 184,
    heroImage: "/images/products/pack.jpg",
    allProductsImage: "/images/bundle/Close_up_product_angle_display_2K_20261013015650.jpg",
    galleryImages: [
      "/images/products/pack.jpg",
      "/images/products/Smartphone.jpg",
      "/images/products/Headphones.jpg",
      "/images/products/Power bank.jpg",
      "/images/products/Charger.jpg",
      "/images/products/Cable.jpg",
      "/images/bundle/Close_up_product_angle_display_2K_20261013015650.jpg",
    ],
    heroImageAlt: "عرض النخبة 5 في 1 — PACK HIGH-TECH 5 EN 1 من سبير ديزاد SPEAR DZ",
    descriptionAr:
      "عرض النخبة 5 في 1 من SPEAR DZ: هاتف ذكي Buzz Prime+ 7 بسعة 128GB ورام 10GB (3GB فعلية + 7GB افتراضية)، سماعات لاسلكية P9 Hi-Fi، شاحن جداري سريع 25W USB-C، باور بانك HOCO J200 بسعة 10,000mAh، وكابل سريع 3 في 1 بسعر 20,400 د.ج مع المعاينة والدفع عند الاستلام.",
    highlightsAr: [
      "هاتف الذكي Buzz Prime+ 7 — سعة تخزين 128GB مع ذاكرة رام 10GB (3GB فعلية + 7GB افتراضية ممتدة) وشبكة 4G LTE",
      "سماعات الرأس اللاسلكية P9 Hi-Fi بصوت نقي عالي الدقة وبلوتوث سريع ومستقر",
      "شاحن سريع جداري 25W بمخرج USB-C مع حماية من الجهد الزائد والحرارة",
      "باور بانك HOCO J200 بسعة 10,000 mAh حقيقية ومنافذ شحن مزدوجة مع مؤشر LED",
      "كابل شحن سريع متعدد 3 في 1 (Type-C / Lightning / Micro-USB) متوافق مع جميع الأجهزة",
    ],
    boxItems: [
      {
        id: 1,
        name: "هاتف الذكي Buzz Prime+ 7 (Smartphone Buzz Prime+ 7)",
        tag: "128GB • 10GB RAM • 4G LTE",
        desc: "سعة تخزين 128GB مع ذاكرة رام 10GB (3GB رام فعلية + 7GB رام افتراضية ممتدة)، شاشة عالية الدقة، يدعم شريحتين مع شبكة 4G LTE وكاميرا متطورة.",
        iconName: "Zap",
        features: ["تخزين 128GB + 10GB RAM", "شريحتان + شبكة 4G LTE", "شاشة عالية الدقة وكاميرا متطورة"],
      },
      {
        id: 2,
        name: "سماعات الرأس اللاسلكية P9 (Casque Sans Fil P9 Hi-Fi)",
        tag: "صوت نقي Hi-Fi",
        desc: "صوت نقي عالي الدقة (Hi-Fi)، اتصال بلوتوث لاسلكي سريع ومستقر، وسائد أذن مريحة للاستخدام الطويل مع أزرار تحكم مدمجة وبطارية تدوم طويلاً.",
        iconName: "Sliders",
        features: ["صوت Hi-Fi عالي الدقة", "وسائد أذن مريحة وقابلة للتهوية", "أزرار تحكم مدمجة"],
      },
      {
        id: 3,
        name: "شاحن سريع جداري 25W بمخرج USB-C (Adaptateur Charge Rapide 25W)",
        tag: "حماية حرارية ذكية",
        desc: "قدرة شحن سريعة تصل إلى 25 واط متوافقة مع أحدث بروتوكولات الشحن السريع وحماية من الجهد الزائد والحرارة.",
        iconName: "Gauge",
        features: ["شحن سريع 25W USB-C", "حماية من الحرارة الزائدة", "حماية ضد تقلب الجهد الكهربائي"],
      },
      {
        id: 4,
        name: "باور بانك HOCO J200 بسعة 10,000 mAh (Batterie Externe HOCO J200)",
        tag: "سعة حقيقية 10,000 mAh",
        desc: "سعة حقيقية 10,000 ملي أمبير، منافذ شحن مزدوجة لشحن جهازين في وقت واحد، مؤشر طاقة LED، وتصميم متين مناسب للسفر والاستخدام اليومي.",
        iconName: "ShieldCheck",
        features: ["سعة حقيقية 10,000 mAh", "منفذا شحن مزدوجان", "مؤشر طاقة LED وتصميم متين"],
      },
      {
        id: 5,
        name: "كابل شحن سريع متعدد 3 في 1 (Câble 3-en-1)",
        tag: "Type-C / Lightning / Micro-USB",
        desc: "رؤوس شحن ثلاثية (Type-C / Lightning / Micro-USB) متوافقة مع جميع أنواع الهواتف والأجهزة، تصميم مضاد للقطع ومقاوم للثني والانحناء.",
        iconName: "Flame",
        features: ["3 رؤوس شحن متكاملة", "غلاف مضفر مقاوم للقطع والانحناء", "شحن فائق السرعة"],
      },
    ],
    crossSellTargetId: "PACK2",
    crossSellHeading: "اكتشف عرض الصوت والطاقة 4 في 1 (PACK SOUND & POWER)",
    crossSellSubtitle: "مكبر صوت بلوتوث Honba BS-232 + ميكروفون كاريوكي + سماعات P9 + باور بانك HOCO + كابل 3 في 1",
    crossSellCtaText: "اضغط هنا لمعاينة عرض الصوت والطاقة 4 في 1",
    seo: {
      title: "عرض النخبة 5 في 1 (PACK HIGH-TECH 5 EN 1) — 20,400 د.ج | سبير ديزاد SPEAR DZ",
      description:
        "عرض النخبة 5 في 1 من SPEAR DZ: هاتف Buzz Prime+ 7، سماعات P9، باور بانك HOCO 10,000mAh، شاحن سريع 25W، وكابل 3 في 1 بـ 20,400 د.ج مع الدفع عند الاستلام.",
      keywords: [
        "SPEAR DZ",
        "سبير ديزاد",
        "Buzz Prime+ 7",
        "PACK HIGH-TECH 5 EN 1",
        "باور بانك HOCO J200",
        "الجزائر",
        "الدفع عند الاستلام",
      ],
    },
  },

  PACK2: {
    id: "PACK2",
    slug: "pack_sound_4in1",
    route: "/pack2",
    nameAr: "عرض الصوت والطاقة 4 في 1 (PACK SOUND & POWER)",
    nameFr: "PACK SOUND & POWER 4 EN 1 (Enceinte + Casque + Power Bank + Câble)",
    subtitleAr: "مكبر صوت Honba BS-232 مع ميكروفون كاريوكي وسماعات P9 وباور بانك HOCO 10,000mAh وكابل 3 في 1",
    badgeAr: "العرض الأكثر طلباً • كمية محدودة",
    badgeColor: "bg-emerald-600",
    priceDzd: 6600,
    alternatePriceDzd: 6600,
    originalPriceDzd: 10500,
    savingsDzd: 3900,
    rating: 4.9,
    reviewsCount: 142,
    heroImage: "/images/pack-2.jpg",
    allProductsImage: "/images/pack-2.jpg",
    galleryImages: [
      "/images/pack-2.jpg",
      "/images/products/Headphones.jpg",
      "/images/products/Power bank.jpg",
      "/images/products/Cable.jpg",
    ],
    heroImageAlt: "عرض الصوت والطاقة 4 في 1 — PACK SOUND & POWER من سبير ديزاد SPEAR DZ",
    descriptionAr:
      "عرض الصوت والطاقة 4 في 1 من SPEAR DZ: مكبر صوت بلوتوث Honba BS-232 مع ميكروفون كاريوكي، سماعات رأس لاسلكية P9 Hi-Fi، باور بانك HOCO J200 بسعة 10,000mAh، وكابل شحن سريع 3 في 1 بـ 6,600 د.ج مع المعاينة والدفع عند الاستلام.",
    highlightsAr: [
      "مكبر صوت بلوتوث Honba BS-232 مزدوج مع إضاءة توربينية زرقاء وميكروفون كاريوكي سلكي",
      "سماعات الرأس اللاسلكية P9 Hi-Fi بصوت نقي وبلوتوث مستقر",
      "باور بانك HOCO J200 بسعة حقيقية 10,000 mAh ومؤشر طاقة LED",
      "كابل شحن سريع متعدد 3 في 1 (120W / 6A) متوافق مع جميع الأجهزة",
    ],
    boxItems: [
      {
        id: 1,
        name: "مكبر صوت بلوتوث Honba BS-232 مع ميكروفون كاريوكي",
        tag: "بلوتوث + كاريوكي + USB/TF",
        desc: "مكبر صوت مزدوج قوي مع إضاءة توربينية زرقاء، صوت عالي الدقة وصافي، ميكروفون كاريوكي سلكي، مدخل USB وبطاقة TF وبلوتوث سريع.",
        iconName: "Flame",
        features: ["مكبر صوت مزدوج بإضاءة LED", "ميكروفون كاريوكي سلكي مرفق", "بلوتوث 5.0 + USB + TF"],
      },
      {
        id: 2,
        name: "سماعات الرأس اللاسلكية P9 Hi-Fi",
        tag: "صوت نقي Hi-Fi",
        desc: "صوت نقي عالي الدقة، اتصال بلوتوث لاسلكي مستقر، وسائد أذن مريحة للاستخدام الطويل مع أزرار تحكم مدمجة.",
        iconName: "Sliders",
        features: ["صوت بلوتوث عالي الدقة", "وسائد أذن مريحة", "أزرار تحكم مدمجة"],
      },
      {
        id: 3,
        name: "باور بانك HOCO J200 بسعة 10,000 mAh",
        tag: "سعة حقيقية 10,000 mAh",
        desc: "سعة حقيقية 10,000 ملي أمبير، منافذ شحن مزدوجة لشحن جهازين في وقت واحد، مؤشر طاقة LED، وتصميم متين مناسب للسفر والاستخدام اليومي.",
        iconName: "ShieldCheck",
        features: ["سعة 10,000 mAh حقيقية", "منفذا إخراج USB", "مؤشر LED لمستوى الشحن"],
      },
      {
        id: 4,
        name: "كابل شحن سريع متعدد 3 في 1 (120W / 6A)",
        tag: "Type-C / Lightning / Micro-USB",
        desc: "رؤوس شحن ثلاثية (Type-C / Lightning / Micro-USB) متوافقة مع جميع أنواع الهواتف والأجهزة، تصميم مضاد للقطع ومقاوم للثني والانحناء.",
        iconName: "Zap",
        features: ["3 رؤوس شحن متكاملة", "شحن فائق السرعة 120W / 6A", "تصميم مضاد للقطع والالتواء"],
      },
    ],
    crossSellTargetId: "PACK1",
    crossSellHeading: "اكتشف عرض النخبة 5 في 1 (PACK HIGH-TECH 5 EN 1)",
    crossSellSubtitle: "باقة متكاملة تضم هاتف Buzz Prime+ 7 وسماعات P9 وباور بانك HOCO وشاحن 25W وكابل 3 في 1",
    crossSellCtaText: "اضغط هنا لمعاينة عرض النخبة 5 في 1",
    seo: {
      title: "عرض الصوت والطاقة 4 في 1 (PACK SOUND & POWER) — 6,600 د.ج | سبير ديزاد SPEAR DZ",
      description:
        "عرض الصوت والطاقة 4 في 1 من SPEAR DZ: مكبر صوت Honba BS-232 مع ميكروفون كاريوكي، سماعات P9، باور بانك HOCO 10,000mAh، وكابل 3 في 1 بـ 6,600 د.ج.",
      keywords: [
        "PACK SOUND & POWER",
        "Honba BS-232",
        "سماعات P9",
        "باور بانك HOCO J200",
        "SPEAR DZ",
        "الجزائر",
      ],
    },
  },

  PACK3: {
    id: "PACK3",
    slug: "speaker_mic_bs232",
    route: "/pack3",
    nameAr: "مكبر صوت بلوتوث BS-232A + ميكروفون كاريوكي",
    nameFr: "Enceinte Bluetooth BS-232A + Microphone Karaoké",
    subtitleAr: "مكبر صوت مزدوج قوي بإضاءة LED زرقاء وشاشة رقمية مع ميكروفون كاريوكي سلكي مرفق",
    badgeAr: "سبيكر + مايك • كمية محدودة",
    badgeColor: "bg-amber-600",
    priceDzd: 5600,
    originalPriceDzd: 7500,
    savingsDzd: 1900,
    rating: 4.9,
    reviewsCount: 96,
    heroImage: "/images/speaker-mic.jpg",
    allProductsImage: "/images/speaker-mic.jpg",
    galleryImages: ["/images/speaker-mic.jpg"],
    heroImageAlt: "مكبر صوت بلوتوث BS-232A مع ميكروفون كاريوكي من سبير ديزاد SPEAR DZ",
    descriptionAr:
      "مكبر صوت بلوتوث Tiba BS-232A مع ميكروفون كاريوكي سلكي مرفق من SPEAR DZ: صوت مزدوج قوي مع إضاءة LED زرقاء وشاشة رقمية، بلوتوث، USB، بطاقة TF، راديو FM ومدخل AUX بـ 5,600 د.ج مع الدفع عند الاستلام.",
    highlightsAr: [
      "مكبر صوت مزدوج قوي Tiba BS-232A مع إضاءة LED زرقاء وشاشة رقمية",
      "ميكروفون كاريوكي سلكي مرفق في العلبة",
      "اتصال بلوتوث لاسلكي سريع مع مداخل USB وبطاقة TF وراديو FM وAUX",
      "معاينة قبل الدفع وتوصيل سريع عبر 58 ولاية جزائرية",
    ],
    boxItems: [
      {
        id: 1,
        name: "مكبر صوت بلوتوث Tiba BS-232A مع ميكروفون كاريوكي",
        tag: "بلوتوث • USB • TF • FM • AUX",
        desc: "مكبر صوت مزدوج قوي مع إضاءة LED زرقاء، شاشة رقمية، ميكروفون كاريوكي سلكي مرفق، بلوتوث، مدخل USB وبطاقة TF وراديو FM وAUX.",
        iconName: "Flame",
        features: [
          "مكبر صوت مزدوج بإضاءة LED زرقاء",
          "ميكروفون كاريوكي سلكي مرفق",
          "بلوتوث + USB + TF + راديو FM + AUX",
        ],
      },
    ],
    crossSellTargetId: "PACK2",
    crossSellHeading: "اكتشف عرض الصوت والطاقة 4 في 1 (PACK SOUND & POWER)",
    crossSellSubtitle: "احصل على مكبر الصوت + سماعات P9 + باور بانك HOCO 10,000mAh + كابل 3 في 1 بـ 6,600 د.ج فقط",
    crossSellCtaText: "اضغط هنا لمعاينة عرض الصوت والطاقة 4 في 1",
    seo: {
      title: "مكبر صوت بلوتوث BS-232A + ميكروفون كاريوكي — 5,600 د.ج | سبير ديزاد SPEAR DZ",
      description:
        "مكبر صوت بلوتوث BS-232A مع ميكروفون كاريوكي من SPEAR DZ: إضاءة LED زرقاء، شاشة رقمية، USB، TF، FM وAUX بـ 5,600 د.ج مع الدفع عند الاستلام.",
      keywords: ["BS-232A", "مكبر صوت بلوتوث", "ميكروفون كاريوكي", "SPEAR DZ", "سبير ديزاد", "الجزائر"],
    },
  },
};

export const STOREFRONT_PACK_ALIASES: Record<string, StorefrontPackKey> = {
  pack1: "PACK1",
  pack_1: "PACK1",
  pack_hightech_5in1: "PACK1",
  bundle: "PACK1",
  pack2: "PACK2",
  pack_2: "PACK2",
  pack_sound_4in1: "PACK2",
  bundle_2: "PACK2",
  pack3: "PACK3",
  pack_3: "PACK3",
  speaker_mic_bs232: "PACK3",
  bundle_3: "PACK3",
};

export function getAllStorefrontPacks(): StorefrontPack[] {
  return [STOREFRONT_PACKS.PACK1, STOREFRONT_PACKS.PACK2, STOREFRONT_PACKS.PACK3];
}

export function getStorefrontPackById(idOrSlug: string | null | undefined): StorefrontPack | undefined {
  const normalized = typeof idOrSlug === "string" ? idOrSlug.trim().toLowerCase() : "";
  if (!normalized) return undefined;
  const key = STOREFRONT_PACK_ALIASES[normalized];
  if (key) return STOREFRONT_PACKS[key];
  return getAllStorefrontPacks().find(
    (pack) => pack.id.toLowerCase() === normalized || pack.slug.toLowerCase() === normalized,
  );
}

export function getStorefrontPackBySlug(slugOrId: string | null | undefined): StorefrontPack | undefined {
  return getStorefrontPackById(slugOrId);
}

export function matchStorefrontPack(identifier: string | null | undefined): StorefrontPack | undefined {
  const byExact = getStorefrontPackById(identifier);
  if (byExact) return byExact;
  const normalized = typeof identifier === "string" ? identifier.trim().toLowerCase() : "";
  if (!normalized) return undefined;
  return getAllStorefrontPacks().find(
    (pack) =>
      pack.route.replace(/^\/|\/$/g, "").toLowerCase() === normalized.replace(/^\/|\/$/g, "") ||
      pack.nameAr.trim().toLowerCase() === normalized ||
      pack.nameFr.trim().toLowerCase() === normalized,
  );
}
