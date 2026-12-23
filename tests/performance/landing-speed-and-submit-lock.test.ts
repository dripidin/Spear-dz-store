import { shouldUseUnoptimizedImage } from "../../src/lib/media/image-utils";
import { DEFAULT_COD_FORM_CONFIG } from "../../src/lib/settings/storefront-theme";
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
    assert.match(rootLayout, /rel="preconnect"\s+href="https:\/\/tpngekdhrgfbgtsemtzu\.supabase\.co"/);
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

  console.log(`\nALL ${passed} PERFORMANCE & LOCK TESTS PASSED`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
