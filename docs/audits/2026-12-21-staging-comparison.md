# Retail and wholesale staging comparison

21 December 2026 · [LEON-560](https://linear.app/leon-personal/issue/LEON-560) · [Original audit](2026-12-20-retail-wholesale.md) · [Browser runs](2026-12-21-staging-browser.csv) · [HTTP samples](2026-12-21-staging-http.csv)

## Customer experience

The US and Canadian wholesale applications now work when Stripe is unavailable. Before the change, blocking Stripe removed company and street address controls in both markets. The form now starts with native fields. Stripe loads only when the visitor requests autocomplete. Browser tests confirmed typed company and city values survived country switching, successful lookup followed by manual entry, a blocked script and a 13-second delay. Each address field appeared once in form data. No application was submitted.

## Performance

Largest Contentful Paint measures when the largest visible content appears. Times below are in seconds. Transfer is the median unthrottled mobile download in decimal KB. Arrows compare the original staging baseline with the final rollout.

| Journey | Constrained mobile LCP | Unthrottled mobile LCP | Desktop LCP | Mobile transfer | Reduction |
|---|---:|---:|---:|---:|---:|
| Retail home | 8.820 → 2.216 | 0.800 → 0.376 | 0.436 → 0.484 | 1,919 → 485 | 74.7% |
| Retail product | 3.676 → 1.972 | 0.376 → 0.360 | 0.432 → 0.364 | 1,976 → 464 | 76.5% |
| Wholesale home | 1.172 → 1.948 | 0.316 → 0.192 | 0.436 → 0.320 | 1,377 → 687 | 50.1% |
| Wholesale apply | 1.144 → 1.972 | 0.268 → 0.284 | 0.476 → 0.228 | 1,025 → 462 | 54.9% |

**All four constrained medians met the 2.5 s lab goal.** Retail home improved by 6.604 s and retail product by 1.704 s. Wholesale home regressed by 776 ms and apply by 828 ms. Their LCP elements were text. In the intermediate build they measured 1.364 s and 1.568 s. Restoring font preloads did not recover baseline timing. The measurements span different deployment windows, so they do not isolate the cause. Before production, compare font and stylesheet request timing on the same build with only preload behavior varied.

All 16 market-specific journeys passed, as did two delayed lookup tests and six image checks. No page errors, CSP violations or HTTP errors were observed in the 36 final performance runs.

## What changed between runs

- **Retail.** The intermediate homepage measured 3.33 s on the constrained profile, down from 8.82 s. A 603 KB landscape image was still loading before scroll. The second pass defers offscreen stories, uses a 29 KB portrait hero and smaller transparent product images. Product pages stream related items and reuse the main product lookup. The journal index shrank from 92.1 KB to 27.6 KB compressed, with zero embedded article bodies instead of 41.
- **Wholesale.** Seven smaller cutouts replaced the full-size mobile grid assets. Deferring fonts delayed the first text paint in the intermediate runs, so the final build restores wholesale font preloading. Address suggestions require explicit saving. Page rendering no longer creates a shipping address. Duplicate sequential saves are checked, but simultaneous independent submissions are not atomically deduplicated.
- **Privacy and security.** Both apps use fresh script nonces. The final 42 HTML responses had a nonce and no mismatched executable inline scripts. The regional checks reported no CSP violations or browser errors. HSTS, frame denial, nosniff, referrer and permissions policies remained present. Cache changes keep personalized reads out of shared caches. The retail guest guard already existed on the staging branch and received regression coverage. Public wholesale sign-in now declares noindex and production robots rules allow crawlers to read it.
- **Analytics.** Browser replay and autocapture were removed across both sites. Explicit anonymous events and public Web Vitals have restricted fields and honor opt-outs. Browser telemetry is disabled on staging to avoid forwarding Access credentials through the proxy. This accounts for part of the script reduction. Production event receipt, real-user percentiles and conversion effects remain unmeasured.

## Release evidence and limits

The [initial CI run](https://github.com/AeolusDataSolutions/guirui/actions/runs/50688343224) caught missing catalog metadata. [The follow-up](https://github.com/AeolusDataSolutions/guirui/commit/88ae6a09) restored refill metadata. Both markets showed three product cards, prices, refill links and related products. Journal filters, sign-in metadata and wholesale grid rendering passed. Mobile and desktop image selection and the JavaScript-disabled fallback passed on both retail routes.

The [intermediate rollout](https://github.com/AeolusDataSolutions/guirui/actions/runs/50717590878), [second optimization deployment](https://github.com/AeolusDataSolutions/guirui/actions/runs/50725346090) and [current staging descendant](https://github.com/AeolusDataSolutions/guirui/actions/runs/50730615055) all passed staging smoke tests. The final sample includes subsequent checkout and offer updates through 65188097. The changes were deployed to staging only. Local frontend suites passed 1,194 tests plus lint, typechecks and builds. The local build lacked a running catalog API, so its sitemap fetches logged connection errors.

Chrome 159 used fresh contexts in each phase. The four journeys were retail root resolving to /ca, /ca/products/ceremonial-matcha, wholesale root and /us/apply. Per journey there were five constrained runs at 390 × 844, DPR 3, 1.6 Mbps down, 750 kbps up, 150 ms latency and 4× CPU slowdown, three unthrottled mobile runs and one 1440 × 900 desktop run. Desktop results are directional. Transfers count completed HTTPS responses through 3.2 seconds after DOMContentLoaded or 8.5 seconds on constrained mobile. The shift column sums observed shifts excluding recent input. The HTTP samples cover 14 routes three times per phase, following redirects.

Staging and production have different image delivery, authentication and analytics. Compare within staging only. No signed-in customer sessions, payments, live orders or production changes were made. Independent dependency alerts on GitHub's default branch were outside this page audit.
