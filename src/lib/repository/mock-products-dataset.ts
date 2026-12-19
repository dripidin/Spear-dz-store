import type {
  Product,
  VisitorAnalyticsEvent,
  InventoryRecord,
  DeliveryTrackingRecord,
} from "./product-types";

/**
 * SPEAR DZ — Default Fallback Product & Analytics Dataset
 *
 * Strictly aligned with SPEAR DZ's 3 real catalog packs (config/store.config.json).
 * Visitor analytics & courier tracking default to empty arrays so no demo telemetry leaks.
 */

// ── 1. Default Products Catalog ────────────────────────────────────────────────

export const DEFAULT_MOCK_PRODUCTS: Product[] = [
  {
    id: "pack_hightech_5in1",
    sku: "SPEAR-P1-20400",
    title: "عرض النخبة 5 في 1 (PACK HIGH-TECH 5 EN 1)",
    subtitle: "هاتف Buzz Prime+ 7 + سماعات P9 + باور بانك HOCO 10,000mAh + شاحن سريع 25W + كابل 3 في 1",
    description:
      "هاتف الذكي Buzz Prime+ 7 سعة 128GB ورام 10GB (3GB فعلية + 7GB افتراضية)، سماعات لاسلكية P9 Hi-Fi، شاحن سريع جداري 25W USB-C، باور بانك HOCO J200 بسعة 10,000mAh، وكابل سريع 3 في 1.",
    images: [
      "/images/products/pack.jpg",
      "/images/bundle/Close_up_product_angle_display_2K_20261013015650.jpg",
      "/images/products/Smartphone.jpg",
      "/images/products/Headphones.jpg",
      "/images/products/Power bank.jpg",
      "/images/products/Charger.jpg",
      "/images/products/Cable.jpg",
    ],
    sellingPrice: 20400,
    purchaseCost: 17800,
    marketingCostPerOrder: 1200,
    stockQuantity: 40,
    lowStockThreshold: 10,
    status: "active",
    createdAt: "2026-11-01T08:00:00.000Z",
    updatedAt: "2026-11-01T08:00:00.000Z",
  },
  {
    id: "pack_sound_4in1",
    sku: "SPEAR-P2-6600",
    title: "عرض الصوت والطاقة 4 في 1 (PACK SOUND & POWER)",
    subtitle: "مكبر صوت بلوتوث Honba BS-232 مع ميكروفون كاريوكي + سماعات P9 + باور بانك HOCO + كابل 3 في 1",
    description:
      "مكبر صوت بلوتوث Honba BS-232 مزدوج مع ميكروفون كاريوكي سلكي، سماعات رأس لاسلكية P9 Hi-Fi، باور بانك HOCO J200 بسعة 10,000mAh، وكابل شحن سريع متعدد 3 في 1.",
    images: [
      "/images/pack-2.jpg",
      "/images/products/Headphones.jpg",
      "/images/products/Power bank.jpg",
      "/images/products/Cable.jpg",
    ],
    sellingPrice: 6600,
    purchaseCost: 4900,
    marketingCostPerOrder: 800,
    stockQuantity: 50,
    lowStockThreshold: 10,
    status: "active",
    createdAt: "2026-11-01T08:00:00.000Z",
    updatedAt: "2026-11-01T08:00:00.000Z",
  },
  {
    id: "speaker_mic_bs232",
    sku: "SPEAR-P3-5600",
    title: "مكبر صوت بلوتوث BS-232A + ميكروفون كاريوكي",
    subtitle: "مكبر صوت بلوتوث Tiba BS-232A مع ميكروفون كاريوكي سلكي وإضاءة LED زرقاء",
    description:
      "مكبر صوت مزدوج قوي مع إضاءة LED زرقاء، شاشة رقمية، ميكروفون كاريوكي سلكي مرفق، بلوتوث، مدخل USB وبطاقة TF وراديو FM وAUX.",
    images: ["/images/speaker-mic.jpg"],
    sellingPrice: 5600,
    purchaseCost: 3900,
    marketingCostPerOrder: 700,
    stockQuantity: 45,
    lowStockThreshold: 10,
    status: "active",
    createdAt: "2026-11-01T08:00:00.000Z",
    updatedAt: "2026-11-01T08:00:00.000Z",
  },
];

// ── 2. Initial Inventory Records ──────────────────────────────────────────────

export const DEFAULT_MOCK_INVENTORY: InventoryRecord[] = DEFAULT_MOCK_PRODUCTS.map((prod) => {
  return {
    productId: prod.id,
    sku: prod.sku,
    productTitle: prod.title,
    availableQuantity: prod.stockQuantity,
    reservedQuantity: 0,
    totalPhysicalQuantity: prod.stockQuantity,
    lowStockThreshold: prod.lowStockThreshold,
    isLowStock: prod.stockQuantity <= prod.lowStockThreshold,
    stockAdjustments: [
      {
        id: `adj_${prod.sku}_init`,
        productId: prod.id,
        change: prod.stockQuantity,
        quantityBefore: 0,
        quantityAfter: prod.stockQuantity,
        reason: "الرصيد الافتتاحي لمخزن الجزائر العاصمة المركزي (Algiers 16)",
        timestamp: prod.createdAt,
        operator: "نظام المخزون الآلي",
      },
    ],
    lastAdjustmentTimestamp: prod.createdAt,
    lastAdjustmentReason: "الرصيد الافتتاحي لمخزن الجزائر العاصمة المركزي (Algiers 16)",
  };
});

// ── 3. First-Party Visitor & Conversion Analytics Events ───────────────────────

export const DEFAULT_MOCK_VISITOR_EVENTS: VisitorAnalyticsEvent[] = [];

// ── 4. Delivery & Courier Tracking Mock Data ──────────────────────────────────

export const DEFAULT_MOCK_COURIER_TRACKING: DeliveryTrackingRecord[] = [];
