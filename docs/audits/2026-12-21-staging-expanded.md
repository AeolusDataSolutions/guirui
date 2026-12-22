# Guirui staging follow-up audit

21 December 2026 · [LEON-563](https://linear.app/leon-personal/issue/LEON-563) · [Verified staging rollout 65188097](https://github.com/AeolusDataSolutions/guirui/actions/runs/50730615055) · [48 browser measurements](2026-12-21-staging-expanded.csv)

## Fix first

**1. Reduce the Origin and Brew image downloads.** The retail homepage improvements did not extend to the content pages. On both pages the largest content appeared within 15 ms of the hero image finishing. In these runs the hero download dominated the wait.

| Staging route | Cold mobile transfer | Repeat | Constrained LCP, two runs |
|---|---:|---:|---:|
| [Origin](https://staging.guiruimatcha.com/us/origin) | 1,678 KB | 22 KB | 9.23 / 9.19 s |
| [Brew](https://staging.guiruimatcha.com/us/brew) | 1,535 KB | 32 KB | 8.62 / 8.51 s |
| [Wholesale guides](https://staging-wholesale.guiruimatcha.com/us/guides) | 951 KB | 30 KB | Unmeasured |
| [Journal](https://staging.guiruimatcha.com/us/journal) | 715 KB | 27 KB | Unmeasured |

The aerial image alone used 1,048 KB. Brew loaded a 368 KB hero and a 259 KB sifting image. Supply mobile crops, reserve high priority for the hero and defer offscreen steps. Apply responsive thumbnails to wholesale guides. Repeat five cold runs per page targeting 2.5 s median LCP. Retail staging intentionally bypasses Cloudflare image transformations because of Access (apps/storefront/src/lib/cloudflare-image-loader.ts lines 7–46). Measure production separately before predicting customer impact.

**2. Stop logging raw commerce errors.** Both apps' src/lib/util/medusa-error.ts log full URLs, response bodies and headers. Wholesale src/lib/util/payment-error.ts line 22 logs the Stripe error object. Replace with an allowlist of operation, numeric status, safe error code and correlation ID. Test synthetic failures containing customer details and tokens and assert none reach logs. This is a source finding. No real customer data was inspected and no disclosure was established. [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

**3. Separate server analytics from application success and staging data.** Browser capture is disabled on staging. Backend tracking depends on a configured key, which staging compose passes through. Whether it is populated is unknown. Order events can include stable identifiers, exact promotion codes and attribution including click IDs, landing paths and referrers. Use a staging-specific project or explicit off switch. Minimize fields and test with fabricated events. Wholesale applications await analytics before returning and the helper creates and shuts down a client for each event. Move collection off the response path with retry deduplication. Verify a slow collector cannot delay or duplicate a successful application.

Evidence in apps/backend/src includes utils/posthog.ts lines 10–47, subscribers/analytics-posthog.ts lines 57–82, utils/attribution.ts lines 33–81 and api/store/wholesale/applications/route.ts lines 71–86. Check ambassador and partnership forms for the same pattern.

## Next improvements

**4. Preload only the two normal fonts needed initially.** A browser-only experiment blocked the two italic files and Baskervville 500 while keeping both regular faces. Three trials per condition on the same staging revision produced these medians.

| Wholesale | Default LCP | Filtered LCP | CSS finished, default → filtered |
|---|---:|---:|---:|
| Home | 1,928 ms | 1,656 ms | 1,879 → 1,610 ms |
| Apply | 2,008 ms | 1,720 ms | 1,963 → 1,679 ms |

This saved about 79 KB and suggests competition with the stylesheet explains part of the earlier regression. Blocking requests in a test differs from actually changing preload hints. Keep all weights available on demand, check typography and layout movement, and repeat the comparison before shipping. See apps/wholesale/src/app/fonts.ts.

**5. Standardize wholesale cookie settings.** The live wholesale cache identifier lacked explicit Secure, HttpOnly and SameSite attributes. Retail set all three. This is a cache identifier, separate from authentication. Wholesale src/proxy.ts lines 112–122, 266–272 and 292–299 also use different cookie options than src/lib/data/cookies.ts. Centralize the policy and test both page and redirect responses. Verify which cookies need browser access before requiring HttpOnly. [MDN cookie guidance](https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/Cookies)

**6. Make regression checks match real shopping journeys.** The deployment smoke test checks US copy and image fallback URLs. Add Canadian coverage, browser-selected picture sources, blocked and delayed address lookup, and checkout recovery after idle. Require wholesale configuration in staging CI. Monitor constrained timings for application pages in synthetic tests because client Web Vitals exclude sensitive forms. See scripts/smoke-test.mjs lines 257–352 and .github/workflows/ci.yml lines 472–482.

## Scope and results

The 16 US routes in the CSV each returned 200 on first and repeat navigation, had a single H1 and noindex, and showed no observed CSP violation, page error, HTTP error, broken completed image or horizontal overflow. Repeat transfer stayed under 32 KB. Both robots files disallow staging crawling. Home and account HTML remained private and no-store. Deployment smoke checks also confirmed anonymous wholesale catalog requests returned 401.

Chrome mobile emulation at 390 × 844 and 3× density. Each route had a fresh browser context followed by a same-context revisit. Resource Timing transfer totals include navigation and visible resource sizes after 1.65 seconds past DOMContentLoaded. Cross-origin entries may report zero. The 16 additional constrained trials used 1.6 Mbps down, 750 kbps up, 150 ms latency and 4× CPU slowdown with Chrome network response byte counts. Compare within a profile only. These are lab samples. Signed-in roles, actual checkout or payment completion, server log contents, active analytics configuration, dependency alerts and infrastructure recovery remain unverified. No forms were submitted or deployments changed.
