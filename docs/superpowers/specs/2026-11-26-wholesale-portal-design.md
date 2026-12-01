# Guirui Matcha wholesale portal: design

Status: draft for approval, 2026-11-26.

## 1. Intent

Guirui Matcha is live on Faire, which serves retailers who want net 30/60 terms. The owner wants to control as much of the wholesale experience as possible: the brand presentation, the buyer relationship and the buyer data. Faire controls all three today. The portal is a wholesale site the brand owns. Approved cafés and shops order there, pay upfront, and cafés can set up standing orders that repeat on their own.

The functional reference is Shopify B2B and Faire, trimmed to what a brand with tens of SKUs and a few dozen accounts needs.

## 2. Decisions made with the owner

| Decision | Choice |
| --- | --- |
| Payment model | **Pay upfront only**: card, or bank debit (US ACH, Canadian pre-authorized debit) through Stripe. No net terms. A retailer who wants terms is sent to Faire through the brand's Faire Direct link. |
| Buyers | **Cafés** (matcha as an ingredient, bulk formats) and **shops** (tins by the case, for resale). |
| Standing orders | **In scope.** Several products per standing order, recurring and charged automatically. |
| Build approach | **B: adopt Medusa's official B2B starter** (`medusajs/b2b-starter`). Its storefront becomes a second site, and its `company`, `quote` and `approval` backend modules are ported into the existing backend. |
| Language | **Translation-ready, English first.** i18n is built in from the start. French copy is added before taking on Québec accounts. |

## 3. Goals, non-goals, anti-goals

**Goals**
- A business applies, the owner approves it in the Medusa admin, and only then does it see wholesale prices and order.
- Cafés and shops each find the formats meant for them, with wholesale price shown next to the suggested retail price (MSRP).
- Checkout takes card or bank debit. Nothing ships before payment has cleared.
- Opening-order and reorder minimums, plus case sizes, are enforced by the server and not only in the UI.
- A café can create a standing order with several products and a cadence, and can skip, pause, edit or cancel it itself.
- Shops get a downloadable line sheet (a PDF price list).
- Anyone looking for payment terms is offered the Faire Direct link.

**Non-goals for this project**
- Net terms, credit limits, receivables, dunning for unpaid invoices, and third-party B2B terms providers.
- Faire order and inventory sync. That is a separate project, and `docs/faire-interoperability.md` stays as its starting point.
- Team logins and multiple locations per business. The starter's employee model is kept, but only the one admin employee created at signup is used, and the "invite employee" UI stays hidden.
- Spending limits and buyer-side approval chains. The ported modules remain, but these features stay switched off and their UI stays hidden.

**Anti-goals: the project fails if any of these happen, even if every feature works**
- Wholesale prices can be read by anyone who isn't an approved account, through the UI or the public Store API.
- Retail checkout, retail subscriptions or retail emails regress.
- An order ships before its payment has cleared.
- A standing order charges twice or creates duplicate orders. The retail subscriptions plugin had exactly this class of bug, which needed local patches.
- Wholesale buyers receive retail emails, retail links or the retail Flight credit code.

## 4. Constraints

- **Stack today.** Medusa 2.21.2, pnpm 9, Turborepo, Node 22.22+. The retail storefront is Next.js 15.5 with React 19. Deployment is Docker Compose on Coolify behind Traefik and Cloudflare. See `docs/architecture.md` and `docs/infrastructure.md`.
- **The starter targets Medusa 2.23.0** (2.23.1 is the latest release). The backend must be upgraded first. 2.23 brings:
  - Express 5 route matching.
  - React 19 and Tailwind 4 for admin extensions.
  - BullMQ 6 and ioredis 6 for the Redis event bus and workflow engine. This migration is **one-way**: scheduled jobs are migrated on startup and cannot be downgraded, so every instance must be deployed together.
  - Cart completion requires a shipping method when variants have a shipping profile (2.23.1).

  Upgrade guide: https://docs.medusajs.com/learn/update.
- **Retail subscriptions plugin.** `@reorderjs/reorder` 1.1.1 pins its peers to Medusa 2.19.0, is untested on 2.22 or 2.23, and ships a prebuilt admin bundle that may need rebuilding. It also carries a local patch (`patches/@reorderjs__reorder.patch`) that must keep applying.
- **Starter facts that shape the work** (reviewed at commit `1c34501`, 2026-11-20):
  - **Payment step.** Checkout uses Stripe's classic `CardElement` with `confirmCardPayment`. It has no Payment Element, no ACH and no PAD, so the step must be replaced.
  - **Self-signup** creates a company immediately, with no approval gate.
  - **Unfixed authorization holes on `main`.** Any logged-in customer can modify any company (open PR #64). Quote routes don't check ownership (open PR #63). Both fixes must be ported, whether or not upstream has merged them.
  - **Approval is client-side only.** The server only blocks a cart that has a pending approval record.
  - **i18n.** The starter has none and hardcodes `lang="en"`.
  - **Search.** Its search index is EUR/USD only and adds a `/store/search` route. This backend already has its own index in `src/search/product.ts`.
  - **Build checks.** It ships `typescript.ignoreBuildErrors: true`.
  - **No deployment files.** It has no Dockerfile or compose files.
  - **Seed script.** It has a demo seed in `migration-scripts/initial-data-seed.ts` that must **not** be copied, because `db:migrate` would run it in production.
  - **Branding.** Branding is hardcoded across templates, with no theme tokens.
- **Existing subscribers react to every order.** `klaviyo-order-placed.ts`, `flight-credit.ts` and the other Klaviyo subscribers have no sales-channel check. Wholesale orders would trigger retail emails and Flight credit codes.
- **Storefront price cache.** The retail storefront caches product prices per visitor and doesn't clear that cache on login. The starter uses the same `_medusa_cache_id` pattern, so the wholesale site must clear product caches on login and logout, or must not cache prices.
- **Project rules.** Follow `AGENTS.md`:
  - Business logic goes in workflows.
  - Mutations go through core-flows.
  - Run `medusa db:generate` for every model change.
  - Never rewrite migrations that have already run.
  - Never disable `@medusajs/*` lint rules.
  - Don't commit secrets.
- **Done outside the code, by the owner:**
  - Cloudflare DNS records.
  - Enabling ACH and PAD in the Stripe dashboard.
  - The Faire Direct URL.
  - Wholesale prices, minimums, case sizes and the 1kg product.
  - Checking Faire's pricing rules (see section 9).

## 5. Approaches considered

- **A. Wholesale section inside the existing storefront.** It would share login, checkout code, i18n and branding. Wholesale gets its own sales channel, and the application, minimums, standing orders and line sheet are custom. This means the most code of our own but only one site. **Not chosen.**
- **B. Adopt the official B2B starter.** Its storefront runs as a second site, and its company, quote and approval modules are ported into the backend. Company accounts, quote requests, approvals and bulk add-to-cart come ready-made. The cost is a second site to rebrand, deploy and maintain, plus the starter's bugs, the security fixes above, a payment-step rewrite and the 2.23 upgrade. **Chosen by the owner.**
- **C. Standing orders on the retail subscriptions plugin.** Rejected. `@reorderjs/reorder` allows one variant per subscription, handles cards only and has no quantity editing, and it has needed four billing-correctness patches already. Standing orders get their own module instead, which borrows the plugin's useful patterns:
  - a per-run lock
  - a run record
  - payment-retry cases
  - saved payment context

## 6. Design

### 6.1 Topology

- **New app `apps/wholesale`.** It is built from the starter's `apps/storefront` (Next 16, React 19), with package name `@dtc/wholesale`, and has its own Dockerfile modelled on `apps/storefront/Dockerfile`.
  - It joins Turbo and CI (lint, typecheck, build), with `ignoreBuildErrors` removed.
  - It runs as a new compose service in `infra/docker-compose.prod.yml` and `infra/docker-compose.staging.yml`.
- **Hosts.**
  - Production: `wholesale.guiruimatcha.com`.
  - Staging: `staging-wholesale.guiruimatcha.com`. This is a single-level name, per `docs/staging.md`, and sits behind the same basic auth as staging.
- **Edge config.** Each host needs:
  - Traefik routers (compose labels and `infra/traefik/guirui-security.yaml`)
  - the HTTP redirect rule
  - `STORE_CORS` and `AUTH_CORS`
  - `infra/verify-security.sh` checks
- **One backend** serves both sites. Wholesale uses its own **sales channel "Wholesale"** with its own publishable key, and the retail channel is untouched.
- **Release migration script** (`src/migration-scripts/release-YYYY-MM-DD-wholesale-setup.ts`). It creates the following, and is idempotent like the existing release scripts:
  - the Wholesale sales channel
  - its publishable key
  - the stock location association
  - the customer group "Wholesale – approved"
  - an empty wholesale price list targeting that group

  The publishable key value reaches the wholesale app as `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` through Coolify env.

### 6.2 Backend modules ported from the starter

- **Modules.** Port `company`, `quote` and `approval` into `apps/backend/src/modules/`, along with their links, workflows, workflow hooks, store and admin routes, middlewares and admin routes.
  - Keep the upstream module names, so future upstream fixes stay easy to diff.
  - Apply the fixes from upstream PRs #63 (quote ownership) and #64 (company membership scoping).
- **Do not port** these:
  - the starter's search index
  - `/store/search` (the wholesale site uses the existing index in `src/search/product.ts`, extended if needed so it filters by sales channel and covers CAD)
  - `initial-data-seed.ts`
  - `region-store-policies.ts`
- **Extend `company`** with application data:
  - `status` (`pending`, `approved`, `rejected`, `suspended`)
  - `business_type` (`cafe`, `shop`, `other`)
  - `website_or_social`
  - `expected_monthly_volume`
  - `us_ein` (optional)
  - `ca_gst_hst_number` (optional)
  - `resale_certificate_file_id` (optional)
  - `tax_exempt` (boolean, default false)
  - `approved_at`
  - `approved_by`
  - `notes`

  Then run `medusa db:generate company`.
- **Approvals and spending limits** stay off. The `approval_settings` flags stay false, employee `spending_limit` stays 0, and the related storefront UI is hidden. The core-flow hooks stay registered because they are no-ops without data.

### 6.3 Application and approval

1. **Applying.** The wholesale site's signup becomes a **wholesale application**. It collects:
   - business name, type, addresses and country (US or CA)
   - contact name, email and phone
   - website or Instagram
   - expected monthly volume
   - EIN or GST/HST number (optional)
   - for US shops, a resale certificate upload (PDF or image, stored privately through the existing file module)

   A workflow creates the customer, the company (`status = pending`) and the admin employee. Klaviyo sends "application received" to the applicant and a notification to `cafes@guiruimatcha.com`.
2. **While pending.** A pending account can log in and browse the catalog. Instead of prices it sees "Application under review", and it cannot add to cart.
3. **Approving.** In the admin, the Companies page lists pending applications with their details and a link to the certificate. The owner approves or rejects.
   - **On approval**, a workflow:
     - sets `status = approved`
     - adds the company to the "Wholesale – approved" customer group
     - optionally sets `tax_exempt`
     - emits an event that drives a Klaviyo "approved" email
   - **On rejection**, a workflow sets `status = rejected` and sends a polite email that offers the Faire link.
4. **Server-side gate.** `addToCartWorkflow.validate`, `updateCartWorkflow.validate` and `completeCartWorkflow.validate` hooks reject carts in the Wholesale sales channel unless the customer's company is `approved`. Retail carts are unaffected.
5. **Existing retail customers.** One backend serves both sites, so a café that bought retail already has a customer with that email.
   - Logging in on the wholesale site with the retail credentials leads to the application form, and the company is attached to the **existing** customer.
   - The application workflow never creates a second customer for an email that already has an account.
   - A brand-new applicant's customer is created with `metadata.signup_channel = "wholesale"`.
6. **Group membership follows company status.** Price visibility works through one shared customer group, "Wholesale – approved", and group membership belongs to customers, not companies. So:
   - The approve workflow adds every employee's customer to the group. In this project that is just the admin employee.
   - **Suspend** (an admin action on an approved company) sets `status = suspended`, removes those customers from the group and pauses the company's standing orders. Reinstating reverses all three.
   - Rejecting a company that had been approved behaves like suspend.
   - The starter's 1:1 `company–customer_group` link is **not** used for this shared group, because a 1:1 link can't attach one group to many companies. Leave that link unset.
   - Any admin user can approve, reject or suspend. Today the owner is the only admin user.
7. **One currency per company.** A company is locked to the region and currency of its country (US to USD, CA to CAD). Only an admin can change this. Every wholesale variant carries both USD and CAD prices: base (MSRP) and price list.

### 6.4 Catalog and pricing

> **Owner decision, 2026-12-01: the catalog is behind login.** Signed-out visitors see a short overview of the teas on the home page (`GET /store/wholesale/range`: name, use, one line, photo). Every Store API route that returns products refuses the wholesale key unless the customer's company is pending or approved, and a pending company gets no prices. Buyers see only their own price: MSRP stays the base price in Medusa but isn't shown. This replaces the MSRP lines below.

- **Formats are their own variants.** Wholesale formats are separate variants or products that live only in the Wholesale sales channel.
  - **Case packs.** For example "30g Tin, case of 12". Each case variant is an **inventory kit** pointing at the existing retail inventory item, with `required_quantity = 12`, so stock is shared with retail. The retail catalog already uses this kit pattern for bundles.
  - **Bulk.** For example "100g Pouch, case of N" and a new "1kg Barista Bag". The 1kg bag is a new SKU with its own inventory item, and its details are still to be supplied by the owner.
- **Price hiding.** These are the prices behind the hiding:
  - **Base price** = the suggested retail value of the unit or case (MSRP). This is all the public Store API can return.
  - **Wholesale price** = a price on the "Wholesale – approved" price list. Volume breaks use price-list `min_quantity` rules.
  - Approved buyers see `calculated_price` (wholesale) next to `original_price` (MSRP).
- **Retail prices stay untouched.** The wholesale price list contains **only Wholesale-channel variants**. An approved café that also shops on the retail site still pays retail prices there.
- **Labels.** Products carry a label in product metadata, "For cafés" or "For shops", that the wholesale site shows and can filter by. Everyone approved sees the whole wholesale catalog.
- **Caching.** The wholesale site must not serve cached prices across a login change (see Constraints).
- **Catalog content** is loaded by a `medusa exec` seed script (`src/scripts/seed-wholesale-catalog.ts`). Placeholder prices are clearly marked, and it is run by hand per environment once the owner has supplied the real numbers. It is not a migration script.

> **Free sample box, 2026-12-01 (owner).** One box per business with a 20 g pouch of each of the six teas ("Free sample box", `kind: sample`, price 0, about 100 in stock). Approved buyers only; canceled orders don't count. Checked when adding, changing a quantity and completing the cart (`assert-sample-limits.ts`). An order that totals zero skips payment and may be fulfilled. Standard shipping is free on every wholesale cart (`release-2026-12-05-wholesale-free-shipping`). Pouch images carry the 20 g labels without importer details, made 2026-12-01; the print file is in the media library's `output/guirui-20g-samples`.

### 6.5 Minimums and quantity rules

> **Owner decision, 2026-12-01: quantity ladder per tea.** 1–4 bags at list price, 5–9 about 5% off, 10 and over about 10% off, in USD and CAD (`src/scripts/wholesale-quantity-breaks.ts`, loaded by `release-2026-12-04-wholesale-quantity-breaks`). 25 bags and over are invited to ask for a quote; the last price has no upper limit because a bigger order would otherwise fall back to MSRP. Approved buyers read their ladder from `GET /store/wholesale/price-breaks`, which prices each step the way the cart does. Faire's US/Canada pricing policy says wholesale prices and MSRP must be the same or lower on Faire than elsewhere, including a direct wholesale site; it doesn't mention quantity prices (read 2026-12-01).

> **Owner decision, 2026-11-27: no MOQ on the wholesale portal.** There's no opening or reorder minimum and no case minimum. Buyers can order any quantity of any wholesale variant. Keep the settings described below at zero/off (or skip building them), and don't show a "to go" message in the cart. The rules below are kept only in case minimums come back later.

- **Order minimums** are subtotals before tax and shipping, set per currency:
  - **opening minimum** for a company's first order
  - **reorder minimum** for every later order

  They are stored in a small `wholesale_settings` record, or store metadata (the builder's choice), editable from the admin.
- **Per-variant quantity rules** are optional `min_quantity` and `quantity_increment` values in variant metadata. They are mostly unneeded, because case variants already make one unit equal one case.
- **Enforcement** is in the cart hooks: quantity rules on add and update, and minimums on complete, for the Wholesale channel only. The wholesale cart shows the remaining amount ("$84 to go to the reorder minimum").
- **What counts as the first order.** A company's first order is its first Wholesale-channel order that isn't canceled. A bank-debit order that failed and was canceled doesn't count. A paid quote order does count.
- **Minimums use the item subtotal before discounts.** A Flight credit or other promotion therefore can't push a cart below the minimum once it is applied.
- **Exemptions.** Quotes are exempt from minimums, because the owner sets their price and quantity deliberately. Standing orders can only be created once the company has a first order, so every run is checked against the reorder minimum.

### 6.6 Checkout and payment

- **Payment step.** Replace the starter's payment step with **Stripe's Payment Element**, porting the retail storefront's `payment-container` approach. The backend keeps the single Stripe provider with `automaticPaymentMethods: true`. Methods offered:
  - cards
  - `us_bank_account` (ACH) for USD
  - `acss_debit` (PAD) for CAD

  These methods are enabled in the Stripe dashboard. Other starter providers (PayPal, Adyen, iDEAL, Bancontact, Medusa Payments, "Pay by invoice") are removed.
- **Bank debit settles in a few business days.** Requirement: the buyer gets a clear "order received, payment processing" confirmation, and **no fulfillment happens until Stripe reports success**. A failed debit cancels the order and emails the buyer.
  - **Builder to check.** Confirm against the installed Medusa Stripe provider exactly when the order is created: at cart completion with a pending payment, or by the webhook when the payment succeeds. Then make the admin and the emails reflect that state.
  - **Fulfillment guard, either way.** The server refuses fulfillment of a Wholesale-channel order whose payment isn't captured, so "don't ship unpaid orders" doesn't depend on admin habit. Medusa 2.23.1's `createOrderFulfillmentWorkflow` has no validate hook, so the guard is a middleware on `POST /admin/orders/:id/fulfillments`, the only API path that fulfills orders. Revisit it if a later phase adds another fulfillment path.
  - **Stock while a debit is processing.** If the order is only created once the payment succeeds, stock isn't reserved during the clearing window. At current volumes that's acceptable. The builder should note it, and the guard above still covers shipping.
- **Shipping.** **Owner decision, 2026-11-27: free shipping on every wholesale order**, with no threshold. The Wholesale channel gets one free shipping option per region. Every wholesale variant has a shipping profile (2.23.1 requires a shipping method).
- **Faire Direct.** On the cart, checkout and account pages, the site says "Prefer to pay later? Eligible businesses can get net 60 terms when they order through our Faire shop.", linked to `NEXT_PUBLIC_FAIRE_DIRECT_URL`.
- **Quotes.** The starter's "Request a quote" stays available for unusual orders, such as larger volumes or custom formats. The owner answers quotes in the admin.
  - **Quotes must be paid upfront too.** The starter's accept flow (`customer-accept-quote.ts`) turns the draft order into a real order with no payment, which breaks pay-upfront. Change it so that accepting a quote opens a payment step: Payment Element against the draft order's payment collection. The draft becomes an order only once that payment authorizes (card) or succeeds (bank debit). The fulfillment guard applies as well.
  - **Who can request.** Only `approved` companies, checked in the quote workflow.

### 6.7 Tax

- **US.** A company with `tax_exempt = true` is charged no sales tax. The owner sets this after checking the resale certificate.
  - **Implementation.** A custom tax provider wraps the system provider and returns no tax lines for exempt companies (see the Medusa tax-provider docs). How tax is configured today is otherwise unchanged.
- **Canada.** No exemption flow in this project. The GST/HST number is stored and printed on documents.

### 6.8 Standing orders (custom `standingOrder` module)

**Models**
- `standing_order` (link to customer and company):
  - region
  - sales channel (Wholesale)
  - currency
  - interval (`week` or `month` plus a count)
  - `next_run_at`
  - status (`active`, `paused`, `canceled`)
  - shipping address snapshot
  - shipping option
  - payment: the Stripe account holder and saved payment method, with its type
  - `skip_next`
- `standing_order_item`: variant and quantity.
- `standing_order_run`:
  - scheduled date
  - status (`pending`, `processing`, `succeeded`, `failed`, `skipped`)
  - cart id and order id
  - attempt count
  - last error

  A unique constraint on (standing order, scheduled date) makes runs idempotent.

**Creation**
- From the cart ("Make this a standing order") or from a past order.
- The buyer chooses a cadence and first date and saves a payment method off-session. It uses a Stripe SetupIntent through Medusa's payment account holders and saved payment methods, for cards, ACH and PAD.
- **Validation at save.** The items must meet the reorder minimum and the quantity rules, and every variant must be in the Wholesale channel.

**Running**
1. A scheduled job takes a per-run lock and creates the run record first.
2. It builds a cart in the Wholesale channel for the customer, so that current wholesale prices apply.
3. It re-checks minimums and stock.
4. It charges the saved method off-session and completes the cart.
5. The first-order minimum never applies to runs.

**Failure handling**
- **Out of stock or below minimum** (for example after a price change): the run is held and the buyer and the owner are emailed. Nothing is charged.
- **Card failure:** one retry after 2 days. If it fails again, the standing order is paused and both are emailed.
- **Bank-debit failure:** the order is canceled and the standing order paused.

**Reminders**
- A Klaviyo reminder goes out 3 days before each run, with the items, the expected total and skip or edit links.
- Because bank debit takes days to settle, ACH and PAD standing orders charge enough days early to meet the chosen delivery date. The buyer picks a ship date, and the system works backwards.

**Self-service** (store routes, ownership checked in workflows)
- list
- view
- edit items and quantities
- change cadence, next date, address or payment method
- skip next
- pause and resume
- cancel

**Admin**
- A list of standing orders and upcoming runs, with the ability to pause.
- A widget on order detail marks orders created by a standing order.

### 6.9 Line sheet

- An approved-only store route renders a PDF of the wholesale catalog in the company's currency: image, SKU, case size, wholesale price, MSRP and minimums.
- The admin can download the same PDF to send to prospects.
- The generator library is the builder's choice.

### 6.10 Emails and existing subscribers

- **Retail subscribers.** Every existing order subscriber skips Wholesale-channel orders: `klaviyo-*` and `flight-credit.ts`. A wholesale order must never mint a new Flight code.
- **Customer-level subscribers have no order or channel to check:**
  - **`klaviyo-customer-created.ts`** skips customers with `metadata.signup_channel = "wholesale"`. The wholesale signup workflow must set that metadata when the customer is created.
  - **`klaviyo-password-reset.ts`** builds the reset link with the wholesale host when the customer belongs to a company, and with the retail host otherwise. The password is shared across both sites, so a dual customer resetting from either link can use both.
- **Flight credit.** The `/cafes` page already promises that the Flight sample box is credited against a café's first wholesale order. The `FLIGHT-xxxx` codes created by `flight-credit.ts` must therefore be redeemable at wholesale checkout. Check the promotion's rules (sales channel, customer) and widen them to the Wholesale channel if needed.
- **New Klaviyo events:**
  - Wholesale Application Received / Approved / Rejected
  - Wholesale Order Placed
  - Wholesale Payment Processing / Failed
  - Standing Order Reminder / Run Failed / Paused
  - Quote Sent

  They use the existing `src/utils/klaviyo.ts` helper and templates the owner builds in Klaviyo.

### 6.11 Brand and retail-site touchpoints

- **Rebrand the wholesale app** with the retail storefront's fonts, colours, logo, imagery and footer. Remove:
  - the starter's banner, demo copy and UCP/agent-commerce endpoints (`.well-known/ucp`, `ucp/*`)
  - `app/buy/[items]`
  - unused payment providers
- **Retail site links.** `/cafes` gets an "Apply for a wholesale account" button pointing at the wholesale site. The café inquiry form stays as "Talk to us first". The mega-menu "Wholesale Program" links are pointed at the real pages on the wholesale site.
- **Language: translation-ready, English first.** The wholesale app is built translation-ready from day one.
  - All UI strings, the wholesale emails' copy and the line sheet go through an i18n layer.
  - Locale handling matches the retail site's `en-US`, `en-CA` and `fr-CA` locales, and sends `x-medusa-locale` to the backend.
  - Launch ships English copy only. French (fr-CA) copy is added before the first Québec account is onboarded, and the owner approves it.
  - The i18n library is the builder's choice.

## 7. Phases

Each phase is deployable on its own and goes through staging first.

1. **Phase 1: foundation.**
   - **1a. Upgrade first, on its own.** Upgrade Medusa to 2.23.1 alone, with no wholesale code: dependencies, the Express 5 and Tailwind 4 admin fixes, and a check that the reorder patch still applies.
     - Run a retail regression on staging: checkout (card), subscriptions (signup, renewal, dunning, admin pages), reviews admin, returns and Klaviyo events.
     - Deploy all backend instances together, because of BullMQ 6.
     - If the reorder plugin's admin breaks on 2.23, stop and decide with the owner.
   - **1b. Starter adoption.**
     - Ported modules with the security fixes.
     - Wholesale channel, publishable key and customer group.
     - Company application fields, application and approval, and the server-side gate.
     - The rebranded, translation-ready wholesale app (English copy) on staging and then production.
     - MSRP and wholesale price display.
     - Payment Element with cards.
     - Subscriber channel checks.
     - Faire Direct link.
     - `/cafes` and mega-menu links.
2. **Phase 2: wholesale rules.**
   - Case-pack and bulk variants (seed script).
   - Minimums and quantity rules.
   - ACH and PAD with the payment-processing state.
   - Resale certificate review and the tax-exempt provider.
   - Line sheet PDF.
   - One-click reorder of a past order.
   - Wholesale shipping options.
3. **Phase 3: standing orders.** Module, job, payment setup, reminders, self-service and admin, as in 6.8.

## 8. Testing expectations

- **Backend unit tests** (`*.unit.spec.ts`) for:
  - minimum and quantity-rule calculations
  - standing-order scheduling (next date, the bank-debit lead time)
  - the subscriber channel guards
- **Backend HTTP integration tests** (`integration-tests/http/`), the first ones in this repo:
  - the wholesale gate (a pending company cannot add to cart; a retail cart is unaffected)
  - price hiding (anonymous product reads return MSRP only)
  - company and quote ownership (port the starter's tests and the PR #63/#64 tests)
  - a standing-order run that is idempotent under a double trigger
- **Staging smoke test** extended to the wholesale host.
- **Manual checks on staging before each production deploy:**
  - an end-to-end order with a Stripe test card and test ACH/PAD
  - the full retail regression list from 1a

## 9. Still open for the owner (not blocking the plan)

- **Faire pricing rules.** Check whether Faire forbids offering lower wholesale prices or different MSRPs elsewhere, before setting portal prices.
- **Business numbers.** Wholesale prices: **confirmed 2026-11-27 for 1 kg bags only, in USD**, the same as Faire: 01 Mist $115, 02 Dew $149, 03 Grove $195, 04 Ridge $239, 05 Summit $299, 07 Ember $115. **Grade line-up (owner, 2026-11-27):** 01 Mist is bakery grade, 02 Dew, 03 Grove and 04 Ridge are latte grade, 05 Summit is premium ceremonial grade, and 07 Ember is hojicha (corrected by the owner the same day). **06 isn't available:** list it as out of stock, with no price. 30g tins and the Flight stay off the portal for now. CAD prices, **confirmed by the owner 2026-11-28** (round numbers at about 1.40 CAD per USD): 01 Mist CA$160, 02 Dew CA$210, 03 Grove CA$275, 04 Ridge CA$335, 05 Summit CA$420, 07 Ember CA$160. Also still open: case sizes, and the 1kg Barista Bag specification. Settled 2026-11-27: no minimums, and free shipping on all wholesale orders.

## 10. Calls made by Claude, for the owner to check

These were not decided by the owner. Each is a proposal written into the design above.
- **Second site.** It is served at `wholesale.guiruimatcha.com`, and staging at `staging-wholesale.guiruimatcha.com`.
- **Pricing.** MSRP is the public base price, and the wholesale price is visible only on the approved group's price list. Case packs are inventory kits that share retail stock.
- **One catalog** for every approved account, with "For cafés" and "For shops" labels.
- **Approvals and spending limits** are kept but switched off. Team logins are hidden.
- **Quotes stay**, but must be paid before they become orders, and only approved companies can request them.
- **Retail customers** who apply reuse their existing account. Their retail prices are unaffected.
- **Suspension** removes the price list and pauses standing orders.
- **Minimums** use the item subtotal before discounts. Canceled or failed orders don't count as the first order. Standing orders require a first order.
- **Shipping is enforced by the server.** A Wholesale order can't be fulfilled before its payment is captured.
- **Standing orders.**
  - Reminder 3 days before each run.
  - Out of stock or below minimum: the run is held, nothing is charged, and both sides are emailed.
  - Card failure: one retry, then pause.
  - Bank-debit runs charge early to meet the ship date.
- **US resale exemption** is a manual flag you set after checking the certificate. Canada has no exemption flow.
- **Flight codes** remain redeemable on a café's first wholesale order, as the `/cafes` page already promises.
- **The retail `/cafes` page** keeps its inquiry form and adds an "Apply" button.

## 11. Left to the builder

- Where `wholesale_settings` lives (model or store metadata).
- The PDF library for the line sheet.
- Exact Klaviyo event names and payload shapes.
- Cron frequency for the standing-order job.
- How the wholesale app's price-cache invalidation is done.
- Whether the existing search index is extended or a sales-channel filter is added at query time.
- Admin UI layout for applications and standing orders.
- Whether to extract shared UI from the retail storefront into a package, or copy the few components needed (payment container, brand tokens). Copying is acceptable for this project.
