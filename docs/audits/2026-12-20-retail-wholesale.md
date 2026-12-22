# Guirui retail and wholesale audit

20 December 2026 · [LEON-558](https://linear.app/leon-personal/issue/LEON-558) · [Browser runs](2026-12-20-browser.csv) · [HTTP samples](2026-12-20-http.csv)

**First protect the wholesale application when Stripe cannot load. Then reduce the time it takes mobile shoppers to see the retail homepage.** In parallel, verify analytics masking before expanding session recording. The main security findings concern privacy controls and policy strength. No disclosure was established.

## Production measurements

Chrome 159, fresh contexts, one network location. Mobile was 390 × 844 at 3× pixel density, desktop 1440 × 900. Each row shows the median of three unthrottled mobile runs, one desktop run and one or two constrained mobile runs. The constrained profile used 1.6 Mbps down, 750 kbps up, 150 ms latency and 4× CPU slowdown. Largest Contentful Paint (LCP) measures when the largest visible content appears.

| Journey | Mobile LCP | Desktop LCP | Constrained LCP | Mobile transfer | Scripts | Images |
|---|---:|---:|---:|---:|---:|---:|
| [Retail home](https://guiruimatcha.com/) → /ca | 376 ms | 488 ms | 4,244–4,368 ms | 1,008 KB | 565 KB | 245 KB |
| [Ceremonial Matcha](https://guiruimatcha.com/ca/products/ceremonial-matcha) | 692 ms | 700 ms | 2,104–2,416 ms | 1,376 KB | 596 KB | 588 KB |
| [Wholesale home](https://wholesale.guiruimatcha.com/) | 256 ms | 356 ms | 500 ms | 1,360 KB | 530 KB | 649 KB |
| [US application](https://wholesale.guiruimatcha.com/us/apply) | 216 ms | 208 ms | 516 ms | 1,024 KB | 831 KB | 0 KB |

Transfer counts completed HTTPS responses in decimal KB through 3.2 seconds after DOMContentLoaded, or 8.5 seconds on constrained runs, before scrolling. These are estimates. Text was the largest mobile element on wholesale, so a quick paint says little about form readiness. Wholesale home reached the load event at 5.85 seconds on the constrained connection. Layout movement was small across runs. The CSV sums shifts without recent input during observation, which differs from field CLS.

All 42 public HTTP checks across 14 paths ended at 200 after redirects. Median total HTML request time in US / CA was 222 / 222 ms for retail home, 511 / 417 ms for the product, 266 / 208 ms for wholesale home and 268 / 293 ms for apply. These include connection and transfer. Early Hints appeared on some routes, so first response timing was excluded from the origin analysis.

## Highest priorities

### 1. Keep the wholesale application usable when address lookup fails

**Production browser test.** With Stripe available the US form presented business and address controls inside a secure frame. Blocking Stripe.js locally left Submit visible but no visible company name, street address or manual alternative after scrolling to Business details and waiting 12.5 seconds. The browser logged Stripe load failures. No application was submitted, so server acceptance and abandonment rate are unknown.

The working tree already has a manual button, load error handler and 10-second timeout in apps/wholesale/src/modules/apply/components/application-address-field/index.tsx lines 36–66 and 93–126. Verify this work before implementing another fix. Keep native business and address fields immediately available. Load autocomplete when a visitor approaches the address section. Stripe.js accounted for 289 KB before interaction, about 28% of the initial transfer. Keep checkout payment behavior separate.

**Release check** — exercise US and Canada with normal, delayed and blocked Stripe, keyboard navigation and a country switch. Preserve typed values and focus. Confirm exactly one address payload reaches staging with synthetic data. Measure time until the first usable address field and completion by country without logging field values.

### 2. Reduce competition for the retail hero

**Production browser test.** The 1,200 px tea-garden.webp image took about 116 KB. It started at 397–516 ms and finished at 4,226–4,354 ms, only 14–18 ms before LCP. First paint occurred around 1.55 seconds. The delay is concentrated in image delivery. The HTML already preloads the hero and apps/storefront/src/modules/home/components/hero/index.tsx lines 16–19 already set high priority and quality 55.

Compare 780–960 px mobile crops against the current image at 2× and 3×. Inspect leaf detail and gradients. Test delaying nonessential scripts and below-fold tin components independently so their effect can be isolated. Fonts alone consumed about 140 KB. Inspect which weights the opening screen actually uses. Keep country-specific links in campaigns to avoid a redirect where the market is known.

**Release check** — run at least five identical cold tests per variant. Target median constrained LCP at or below 2.5 seconds without a desktop regression. Check the winning image URL and compare request start, finish and render separately.

### 3. Limit collection on sensitive routes

**Live download and source review.** Both sites fetched roughly 81 KB of PostHog recorder code. In both apps, src/lib/analytics/posthog.ts lines 50–67 enable autocapture and permit recording, mask inputs and target marked text. URL sanitization is present. The account UI can also display email as ordinary text, for example retail profile-email/index.tsx and wholesale profile-card/index.tsx. Downloading the recorder does not establish what was recorded or retained.

Disable replay and broad autocapture on application, account, order and checkout routes, including transitions from a public page. Respect configured privacy choices before initialization. Prefer explicit events with allowlisted properties. Test synthetic names, tax identifiers, addresses and order links in staging across normal navigation, client transitions and errors. Verify that none appear in events, recordings or logs. Keep form completion metrics aggregate.

## Additional performance and reliability work

| Area | Evidence | Change and acceptance test |
|---|---|---|
| Retail guest requests | src/lib/data/cookies.ts lines 13–27 returns an empty object for guests. customer.ts lines 49–69 tests object truthiness and proceeds to request the customer and orders. The main layout lines 22–29 awaits customer, cart and then shipping when applicable. | Check for authorization explicitly as wholesale does. Start independent reads together. Trace zero customer requests on guest pages and no shipping lookup for empty carts. Actual origin call count requires tracing. |
| Product detail | Two lazy story images at y=1,440 and 2,004 fetched 544 KB before scrolling. Product metadata and the page both call getPageProduct. The page then waits for a catalog request of up to 50 items with prices, inventory and variants. See retail products/[handle]/page.tsx lines 18–90 and lib/data/products.ts lines 43–78. | Resize story images and load nearer the viewport. Pass minimal related product fields and defer recommendations. Trace request deduplication before assuming duplicate calls. Keep price, stock and refill selection correct in USD and CAD. |
| Wholesale product grid | All seven lazy cutouts downloaded at 131 CSS px each. The sample box alone took 180 KB at y=1,880. Wholesale next.config.js lines 108–109 disables image optimization. | Provide responsive derivatives including roughly 400 px at 3×. Start with static cutouts and preserve transparency. Target under 325 KB for this grid, then check desktop sharpness. |
| Retail journal | The US index carried 92.5 KB compressed HTML versus 17.4 KB for home. All 41 article block arrays were serialized into the page. The journal page line 47 passes complete articles to the client filter. | Send slug, title, category, summary and hero only. Verify zero article body arrays in the index response, unchanged filter counts and working article links. |
| Account reliability | Local wholesale address-book/index.tsx line 26 calls ensureCompanyShippingAddress while rendering. lib/data/customer.ts lines 65–110 creates an address and separately marks metadata, catching failures. This is local work in progress. | Move seeding to an idempotent onboarding operation or explicit save. Verify zero writes on page reads, a single default after concurrent retries and recovery after a partial failure. |
| Personalized data | Retail customer, cart and order reads use force-cache, with cookie-derived tags. Wholesale customer.ts lines 29–37 requests employee and order data even for general customer reads. No cache leak was observed. | Prefer request-scoped reuse for personal data. Test separate synthetic sessions, logout, cart edits and order changes. Fetch full orders only where needed and preserve spending-limit enforcement. Never broadly cache personalized HTML. |

## Security and search controls

- **Keep the existing baseline.** Both home responses included one-year HSTS with subdomains, frame denial, nosniff, a referrer policy, a permissions policy and CSP. Sampled page HTML was private and no-store. Authentication cookie helpers set HttpOnly, SameSite=Lax and Secure in production. The guest wholesale store redirected to sign-in with its return path. This only verifies the navigation behavior.
- **Tighten script policy in stages.** Both live policies allow unsafe-inline and unsafe-eval for scripts, matching retail next.config.js line 131 and wholesale line 31. Start a stricter report-only policy in staging. Remove eval permission where possible, then use nonces or hashes for required scripts. Validate hydration, Stripe address entry, checkout and analytics before enforcing. Track rendering and caching costs. See [MDN CSP guidance](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP).
- **Preserve regional metadata.** The [retail sitemap](https://guiruimatcha.com/sitemap.xml) had 142 unique locations and [wholesale](https://wholesale.guiruimatcha.com/sitemap.xml) had 16. Alternate links were self-inclusive and reciprocal within both files. Sampled public pages had one H1 and regional canonicals. Product structured data used USD and CAD correctly. Sitemap consistency does not establish that every URL is indexed or reachable.
- **Align account indexing.** Retail account and cart returned noindex. Wholesale sign-in had no robots meta or X-Robots-Tag in the sample. If exclusion is intended, add noindex and coordinate robots rules so crawlers can see it on the public sign-in page. Keep private content authenticated. [Google indexing guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing).

## Verification and boundaries

These are production observations and a separate review of the local tree at 6b899a4a with pre-existing edits. Deployed revision parity was not established. No logins, live submissions, purchases, changes to store data, invasive testing or deployments. Authenticated authorization, payment completion, dependency advisory coverage, production logs and actual conversion impact remain unverified.

For fixes, verify staging CI and the live staging rollout before promotion. Compare real-user 75th percentiles by mobile/desktop, route group and market. Use LCP ≤2.5 s, INP ≤200 ms and CLS ≤0.1 as field goals. These lab runs cannot establish field performance or interaction latency. See [Web Vitals](https://web.dev/articles/vitals). Track retail product-to-cart and wholesale application starts, usable address controls and successful submissions alongside performance.
