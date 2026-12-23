import { NextRequest } from "next/server";

import { resolvePublicMetaPixelRuntimeConfig } from "../../src/lib/analytics/meta-pixel";
import { shouldUseUnoptimizedImage } from "../../src/lib/media/image-utils";
import { resolvePreferredPublicIp } from "../../src/lib/security/client-ip";
import { DEFAULT_COD_FORM_CONFIG } from "../../src/lib/settings/storefront-theme";
import { inspectAlgerianPhone, normalizeAlgerianPhone } from "../../src/lib/types/checkout";
import { middleware } from "../../src/middleware";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`PASS ${String(passed).padStart(2, "0")}: ${name}`);
  };

  await test("Supabase storage URLs go through Next.js Image CDN (AVIF/WebP)", () => {
    assert.equal(
      shouldUseUnoptimizedImage(
        "https://tpngekdhrgfbgtsemtzu.supabase.co/storage/v1/object/public/product-images/products/spear-pack2-sound.jpg",
      ),
      false,
    );
    assert.equal(shouldUseUnoptimizedImage("/images/hero.jpg"), false);
    assert.equal(shouldUseUnoptimizedImage("data:image/png;base64,abc"), true);
    assert.equal(shouldUseUnoptimizedImage("blob:https://speardz.vercel.app/123"), true);
    assert.equal(shouldUseUnoptimizedImage("https://tpngekdhrgfbgtsemtzu.supabase.co/logo.svg"), true);
    assert.equal(shouldUseUnoptimizedImage("https://unconfigured-host.example/photo.jpg"), true);
    assert.equal(shouldUseUnoptimizedImage(""), true);
  });

  await test("next.config.mjs enables long cache TTL and mobile deviceSizes for images", () => {
    const nextConfig = readRepoFile("next.config.mjs");
    assert.match(nextConfig, /unoptimized:\s*false/);
    assert.match(nextConfig, /"image\/avif"/);
    assert.match(nextConfig, /"image\/webp"/);
    assert.match(nextConfig, /minimumCacheTTL:\s*2592000/);
    assert.match(nextConfig, /deviceSizes:\s*\[390,\s*640,/);
    assert.match(nextConfig, /tpngekdhrgfbgtsemtzu\.supabase\.co/);
  });

  await test("RootLayout uses cached public settings snapshot and preconnects Supabase CDN", () => {
    const rootLayout = readRepoFile("src/app/layout.tsx");
    assert.match(rootLayout, /getCachedPublicSettingsSnapshot/);
    assert.doesNotMatch(rootLayout, /getAdminSettingsInternal/);
    assert.match(rootLayout, /rel="preconnect"\s+href=\{supabasePreconnectOrigin\}/);
    assert.match(rootLayout, /https:\/\/tpngekdhrgfbgtsemtzu\.supabase\.co/);
    assert.match(rootLayout, /rel="dns-prefetch"\s+href="https:\/\/connect\.facebook\.net"/);
  });

  await test("Storefront routes use ISR revalidate = 60 instead of force-dynamic", () => {
    const files = [
      "src/app/(storefront)/layout.tsx",
      "src/app/(storefront)/page.tsx",
      "src/app/(storefront)/p/[slug]/page.tsx",
      "src/app/(storefront)/shop/page.tsx",
    ];
    for (const file of files) {
      const src = readRepoFile(file);
      assert.match(src, /export const revalidate = 60;/, `${file} must export revalidate = 60`);
      assert.doesNotMatch(src, /export const dynamic = "force-dynamic";/, `${file} must not force-dynamic`);
    }
  });

  await test("Hero image prioritizes LCP fetchPriority='high' and quality={82}", () => {
    const view = readRepoFile("src/components/storefront/pack/spear-cupertino-product-view.tsx");
    assert.match(view, /fetchPriority="high"/);
    assert.match(view, /quality=\{82\}/);
  });

  await test("COD order form has synchronous double-submit lock and keeps email OFF by default", () => {
    assert.equal(DEFAULT_COD_FORM_CONFIG.showCustomerEmail, false);
    const form = readRepoFile("src/components/storefront/checkout/embedded-cod-order-form.tsx");
    assert.match(form, /const submittingLockRef = useRef\(false\);/);
    assert.match(form, /const \[isRedirecting, setIsRedirecting\] = useState\(false\);/);
    assert.match(
      form,
      /if \(submittingLockRef\.current \|\| orderSubmittedRef\.current \|\| isPending \|\| isRedirecting\) return;/,
    );
    assert.match(form, /submittingLockRef\.current = true;/);
    assert.match(form, /disabled=\{isPending \|\| isRedirecting\}/);
    assert.match(form, /aria-busy=\{isPending \|\| isRedirecting\}/);
  });

  await test("CONSTRAINTS.md exists and AGENTS.md links to it", () => {
    const constraints = readRepoFile("CONSTRAINTS.md");
    assert.match(constraints, /## Floor/);
    assert.match(constraints, /## Enforced with numbers/);
    assert.match(constraints, /showCustomerEmail === false/);
    const agents = readRepoFile("AGENTS.md");
    assert.match(agents, /CONSTRAINTS\.md/);
  });

  await test("Storefront API fetches include trailing slashes and header/product copy says 69 ولاية", () => {
    const form = readRepoFile("src/components/storefront/checkout/embedded-cod-order-form.tsx");
    assert.match(form, /\/api\/delivery-communes\/\?wilaya=/);
    assert.match(form, /"\/api\/delivery-coverage\/"/);
    assert.match(form, /"\/api\/abandoned-orders\/"/);

    const officesHook = readRepoFile("src/lib/use-delivery-offices.ts");
    assert.match(officesHook, /\/api\/delivery-offices\/\?wilaya=/);

    const header = readRepoFile("src/components/storefront/layout/storefront-header.tsx");
    assert.match(header, /69 ولاية/);
    assert.doesNotMatch(header, /58 ولاية/);

    const productView = readRepoFile("src/components/storefront/pack/spear-cupertino-product-view.tsx");
    assert.match(productView, /69 ولاية/);
    assert.doesNotMatch(productView, /58 ولاية/);
  });

  await test("Middleware redirects /speaker and legacy pack routes in a single 301 preserving mixed-case fbclid", () => {
    const fbclid = "IwY2xjawMixedCaseToken_0123456789_AbCdEfGh";
    const req1 = new NextRequest(`https://speardz.vercel.app/speaker?fbclid=${fbclid}&utm_source=facebook`);
    const res1 = middleware(req1);
    assert.equal(res1.status, 301);
    assert.equal(
      res1.headers.get("location"),
      `https://speardz.vercel.app/p/speaker_mic_bs232/?fbclid=${fbclid}&utm_source=facebook`,
    );

    const req2 = new NextRequest(`https://speardz.vercel.app/pack1/?fbclid=${fbclid}`);
    const res2 = middleware(req2);
    assert.equal(res2.status, 301);
    assert.equal(res2.headers.get("location"), `https://speardz.vercel.app/p/pack_hightech_5in1/?fbclid=${fbclid}`);
  });

  await test("/p/[slug]/ exports generateStaticParams + dynamicParams and MetaPixel boots synchronously in <head>", () => {
    const slugPage = readRepoFile("src/app/(storefront)/p/[slug]/page.tsx");
    assert.match(slugPage, /export const dynamicParams = true;/);
    assert.match(slugPage, /export async function generateStaticParams/);

    const rootLayout = readRepoFile("src/app/layout.tsx");
    assert.match(rootLayout, /<MetaPixelHeadScript/);
    assert.match(rootLayout, /resolvePublicMetaPixelRuntimeConfig/);
    assert.match(rootLayout, /rel="preconnect"\s+href="https:\/\/connect\.facebook\.net"/);

    const sfLayout = readRepoFile("src/app/(storefront)/layout.tsx");
    assert.match(sfLayout, /resolvePublicMetaPixelRuntimeConfig/);

    const resolved = resolvePublicMetaPixelRuntimeConfig({
      pixelId: "1865890014396791",
      enabled: true,
      scope: "selected",
      pages: ["/p/speaker_mic_bs232"],
      usdToDzdRate: 280,
    });
    assert.equal(resolved.pixelId, "1865890014396791");
    assert.equal(resolved.usdToDzdRate, 280);
    assert.equal(resolved.scope, "selected");
  });

  await test("resolvePreferredPublicIp ignores internal IPs, checks x-vercel-forwarded-for, and prefers public IPv6", () => {
    const h1 = new Headers({
      "x-vercel-forwarded-for": "127.0.0.1, 105.101.20.30, 2001:4860:4860::8888",
      "x-forwarded-for": "192.168.1.10, 41.96.1.2",
    });
    assert.equal(resolvePreferredPublicIp(h1), "2001:4860:4860::8888");

    const h2 = new Headers({
      "cf-connecting-ip": "10.0.0.1",
      "x-vercel-forwarded-for": "41.104.55.66",
    });
    assert.equal(resolvePreferredPublicIp(h2), "41.104.55.66");
  });

  await test("vercel.json configures Edge 301 redirects for legacy pack URLs with and without trailing slashes", () => {
    const vercelJson = JSON.parse(readRepoFile("vercel.json")) as {
      redirects?: Array<{ source: string; destination: string; statusCode?: number }>;
    };
    const redirects = vercelJson.redirects ?? [];
    const expectedPairs: Array<[string, string]> = [
      ["/speaker", "/p/speaker_mic_bs232/"],
      ["/speaker/", "/p/speaker_mic_bs232/"],
      ["/pack1", "/p/pack_hightech_5in1/"],
      ["/pack1/", "/p/pack_hightech_5in1/"],
      ["/pack2", "/p/pack_sound_4in1/"],
      ["/pack2/", "/p/pack_sound_4in1/"],
      ["/pack3", "/p/speaker_mic_bs232/"],
      ["/pack3/", "/p/speaker_mic_bs232/"],
      ["/pack-2", "/p/pack_sound_4in1/"],
      ["/pack-2/", "/p/pack_sound_4in1/"],
      ["/pack-3", "/p/speaker_mic_bs232/"],
      ["/pack-3/", "/p/speaker_mic_bs232/"],
    ];
    for (const [src, dest] of expectedPairs) {
      const rule = redirects.find((r) => r.source === src);
      assert.ok(rule, `Missing Edge redirect in vercel.json for ${src}`);
      assert.equal(rule.destination, dest);
      assert.equal(rule.statusCode, 301);
    }
  });

  await test("Phone normalization handles Arabic-Indic digits and rejects ONLY impossible repeated digits (not 0555123456)", () => {
    assert.equal(normalizeAlgerianPhone("٠٥٥٥١٢٣٤٥٦"), "0555123456");
    assert.equal(normalizeAlgerianPhone("۰۶۶۱۱۱۲۲۳۳"), "0661112233");

    const repeated = inspectAlgerianPhone("0555555555");
    assert.equal(repeated.valid, false);
    assert.equal(repeated.reason, "impossible_repeated_digits");

    const repeatedMobile2 = inspectAlgerianPhone("0777777777");
    assert.equal(repeatedMobile2.valid, false);
    assert.equal(repeatedMobile2.reason, "impossible_repeated_digits");

    const legitimate = inspectAlgerianPhone("0555123456");
    assert.equal(legitimate.valid, true);
    assert.equal(legitimate.digitCount, 10);
    assert.equal(legitimate.reason, "ok");
  });

  await test("COD form shows permanent pre-CTA total/delivery strip, tel keyboard mode, and Enter-key guard", () => {
    const form = readRepoFile("src/components/storefront/checkout/embedded-cod-order-form.tsx");
    assert.match(form, /inputMode="tel"/);
    assert.match(form, /data-testid="cod-pre-submit-summary"/);
    assert.match(form, /e\.key === "Enter"/);
    assert.match(form, /inspectAlgerianPhone/);
  });

  await test("Meta OrderDelivered Custom & Lookalike Audience runbook exists", () => {
    const runbook = readRepoFile("docs/META_ORDER_DELIVERED_AUDIENCES.md");
    assert.match(runbook, /OrderDelivered/);
    assert.match(runbook, /Lookalike/);
    assert.match(runbook, /Purchase/);
  });

  console.log(`\nALL ${passed} PERFORMANCE & LOCK TESTS PASSED`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
