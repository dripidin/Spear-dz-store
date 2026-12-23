# CONSTRAINTS.md

Last reviewed: 2026-12-23 by SPEAR DZ Engineering

This file is the written quality contract for `speardz.vercel.app`.
Every number below has a stated reason and an exact command that verifies it.
Do not weaken thresholds, silence checkers, or skip tests to make a change pass.

## Floor (always enforced)

- No new suppression comments (`@ts-ignore`, `eslint-disable`) without an entry in Exceptions.
- No unimplemented stubs (`throw new Error("Not implemented")`, silent empty `catch {}` hiding failures).
- No skipped or deleted tests without a stated reason in the commit message.
- No secrets, tokens, API keys, passwords, or customer PII in source control or logs.
- Never mutate, lowercase, splice, or truncate real `fbclid` / `_fbc` values (`capi-param-builder-nodejs` + `validateMetaFbcPayload`).
- Keep `DEFAULT_COD_FORM_CONFIG.showCustomerEmail === false` by default (owner controls it from the landing editor; post-purchase email opt-in lives on `/checkout/confirmation`).
- Do not weaken `CONSTRAINTS.md` to make a change pass.

## Enforced with numbers

| Dimension | Rule | Why this number | Checked by | Runs at |
|-----------|------|-----------------|------------|---------|
| Types | Zero TypeScript errors | Prevents broken props/server actions in prod | `npx tsc --noEmit` | task end, CI |
| Lint | Zero Biome errors on changed files | Keeps formatting & safety rules consistent | `npx biome check <changed files>` | pre-commit (Husky) |
| Build | Exit code 0 | Confirms Next.js 15 routes, ISR & bundles compile | `npm run build` | task end, release |
| Secrets | Zero value-pattern matches on staged diff | Blocks accidental credential leaks | Value-pattern scan (`JWT`, `sb_secret_`, `EAA`, `AIza`, Telegram token, hex 32+) | pre-commit / release |
| Meta & Risk Regressions | 100% pass across core suites | Protects `fbc` integrity, funnel dedup, EMQ, anti-spam & receipt opt-in | `npx tsx tests/integrations/meta-fbc-integrity.test.ts` + `meta-funnel-dedup-and-receipt.test.ts` + `meta-emq-enrichment.test.ts` + `tests/risk/checkout-phone-typing-and-spam-visibility.test.ts` + `tests/performance/landing-speed-and-submit-lock.test.ts` | task end, release |
| Image CDN Optimization | Supabase storage URLs must use `/_next/image` (AVIF/WebP) | Raw hero images reached `2182.9 KB` (`pack_sound_4in1`), hurting mobile LCP | `tests/performance/landing-speed-and-submit-lock.test.ts` + live check (`nextImgCount > 0`) | task end, post-deploy |
| Storefront Caching | Storefront routes export `revalidate = 60` (no `force-dynamic`) | Enables Vercel Edge ISR caching while preserving instant admin invalidation | `tests/performance/landing-speed-and-submit-lock.test.ts` + live check (`x-vercel-cache`) | task end, post-deploy |
| Double-Submit Protection | Synchronous `submittingLockRef` + `isRedirecting` lock in COD form | Stops rapid double-taps from creating duplicate orders before navigation | `tests/performance/landing-speed-and-submit-lock.test.ts` | task end |
| Core Web Vitals (Production Target) | LCP `≤ 2500ms`, cached TTFB `≤ 300ms`, CLS `≤ 0.1` | Core Web Vitals "good" threshold; directly lowers Meta Cost per Result | Live HTTP TTFB probe + PageSpeed Insights / Lighthouse on `https://speardz.vercel.app` | post-deploy |

## Measured, not yet enforced (Ratchet)

| Metric | Baseline (2026-12-23 pre-fix) | Direction |
|--------|-------------------------------|-----------|
| `/` live TTFB | `629 ms` (`x-vercel-cache: MISS`, `force-dynamic`) | must decrease (`≤ 300 ms` on HIT) |
| `/p/pack_hightech_5in1/` live TTFB | `425 ms` (`x-vercel-cache: MISS`, `force-dynamic`) | must decrease (`≤ 300 ms` on HIT) |
| `/p/speaker_mic_bs232/` live TTFB | `366 ms` (`x-vercel-cache: MISS`, `force-dynamic`) | must decrease (`≤ 300 ms` on HIT) |
| Optimized `/_next/image` count on `/` | `0` (`37` raw Supabase URLs) | must stay `> 0` |
| `spear-pack2-sound.jpg` transfer size | `2182.9 KB` (raw JPEG) | must stay dramatically lower (AVIF/WebP) |

## Exceptions

| ID | Rule | Path | Reason | Owner | Expires |
|----|------|------|--------|-------|---------|
