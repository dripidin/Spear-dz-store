import type {
  ProductCustomField,
  ProductOptionGroup,
  ProductShippingPolicy,
  ProductVariantOffer,
} from "@/lib/delivery/shipping-policy";

import { STOREFRONT_PACKS as RAW_STOREFRONT_PACKS } from "./storefront-packs.data.mjs";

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

export const STOREFRONT_PACKS = RAW_STOREFRONT_PACKS as unknown as Record<StorefrontPackKey, StorefrontPack>;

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
