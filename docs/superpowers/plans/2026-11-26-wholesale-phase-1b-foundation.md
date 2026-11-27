# Phase 1b: Wholesale Portal Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the wholesale foundation: ported B2B starter modules with the upstream security fixes, an application and approval flow, a server-enforced "approved buyers only" gate with hidden wholesale prices, and a rebranded, translation-ready `apps/wholesale` site that takes card payments, on staging first and then production.

**Architecture:**
- One backend serves two sites. Wholesale is a separate sales channel with its own publishable key. Wholesale prices live only on a price list that targets one shared customer group, "Wholesale – approved". Company status drives group membership, so price visibility follows approval.
- The `company`, `quote` and `approval` modules are ported from `medusajs/b2b-starter` at commit `1c34501` (module names unchanged). Business rules live in workflows; the gate and the fulfillment guard are server-side.
- The wholesale storefront is `apps/wholesale` (`@dtc/wholesale`), built from the starter's storefront with unwanted features removed, the retail brand applied, `next-intl` for translation, and the Stripe Payment Element (cards only) at checkout.

**Tech Stack:** Medusa 2.23.1 (phase 1a has landed), Jest with `@swc/jest` and `medusaIntegrationTestRunner`, Next.js 16 and React 19 (wholesale only), Tailwind 3, `next-intl`, Stripe Payment Element, Docker Compose on Coolify, Traefik, Klaviyo.

**Spec:** `docs/superpowers/specs/2026-11-26-wholesale-portal-design.md` (sections 6.1 to 6.4, 6.6, 6.10, 6.11 and 7 item 1b). Phase 1a plan: `docs/superpowers/plans/2026-11-26-wholesale-phase-1a-medusa-upgrade.md`.

## Global Constraints

Spec values, copied verbatim. Every task's requirements include this section.

- **Company statuses:** `pending`, `approved`, `rejected`, `suspended`. **Business types:** `cafe`, `shop`, `other`.
- **Company fields added:** `status`, `business_type`, `website_or_social`, `expected_monthly_volume`, `us_ein` (optional), `ca_gst_hst_number` (optional), `resale_certificate_file_id` (optional), `tax_exempt` (boolean, default false), `approved_at`, `approved_by`, `notes`. Run `medusa db:generate company` after the model change.
- **Names:** sales channel "Wholesale"; customer group "Wholesale – approved"; hosts `wholesale.guiruimatcha.com` (production) and `staging-wholesale.guiruimatcha.com` (staging, same basic auth as staging, single-level name). App package `@dtc/wholesale`.
- **Currency:** a company is locked to its country: US to USD, CA to CAD. Only an admin changes it.
- **Pay upfront.** No net terms. The Faire Direct link comes from `NEXT_PUBLIC_FAIRE_DIRECT_URL` and shows on the cart, checkout and account pages. Card only in 1b.
- **Prices:** base price is MSRP (the only price the public Store API can return). Wholesale price exists only on the "Wholesale – approved" price list. Approved buyers see `calculated_price` next to `original_price`.
- **Gate:** `addToCartWorkflow.validate`, `updateCartWorkflow.validate` and `completeCartWorkflow.validate` reject Wholesale-channel carts unless the customer's company is `approved`. Retail carts are unaffected.
- **Subscribers:** every existing order subscriber skips Wholesale-channel orders (`klaviyo-*` and `flight-credit.ts`). `klaviyo-customer-created.ts` skips customers with `metadata.signup_channel = "wholesale"`. `klaviyo-password-reset.ts` uses the wholesale host when the customer belongs to a company.
- **Approvals and spending limits** stay off (`approval_settings` flags false, `spending_limit` 0, UI hidden). Employee invite UI stays hidden.
- **Do not port** the starter's search index, `/store/search`, `initial-data-seed.ts`, `region-store-policies.ts`, UCP endpoints (`.well-known/ucp`, `ucp/*`), `app/buy/[items]`, or the PayPal, Adyen, iDEAL, Bancontact, Medusa Payments and "Pay by invoice" providers.
- **Not in 1b:** case-pack catalog seed, minimums, ACH/PAD, tax-exempt provider, line sheet, standing orders, paid quote acceptance.
- **Code style:** no semicolons, double quotes, 2-space indent, kebab-case files, no emojis. Business logic in workflows. Mutations through core-flows. Run `medusa db:generate <module>` after model changes. Never edit existing migrations. Never disable `@medusajs/*` lint rules. Never commit `.env` files. Import from `@medusajs/framework/*` subpaths, never the root.
- **Commits:** conventional (`feat:`, `fix:`, `chore:`, `test:`). Every commit message ends with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Use `git commit -m "<subject>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
- **Pushing and deploys:** get the owner's go-ahead before any push. Staging is deployed by cherry-picking onto `origin/staging` (it diverges from `main`; see `docs/staging.md`), never by force-push. Production is a merge to `main`.

## Assumptions and decisions already made

- Phase 1a has landed: the repo is on Medusa 2.23.1, backend admin on React 19 and Tailwind 4, `@medusajs/ui` 4.3.0, and the HTTP integration harness exists (`apps/backend/integration-tests/http/platform.spec.ts`, `apps/backend/.env.test.template`, an integration step in the CI `e2e` job). This plan reuses that harness.
- **One handler per hook.** `workflows-sdk` throws `Cannot define multiple hook handlers for the <name> hook` when a hook is registered twice (`create-hook.js`, installed 2.21.2, unchanged in design). The starter already registers `validate` on all three cart workflows, so the gate is added **inside the starter's existing hook files**, never as a second file. Task 1 adds a test that pins this.
- **No `validate` hook on `createOrderFulfillmentWorkflow`.** In v2.23.1 it only has `fulfillmentCreated`, and that hook's input (`fulfillment`, `additional_data`) carries no order id. Its only caller in the API is `POST /admin/orders/:id/fulfillments`. The guard is therefore a route middleware on that path (Task 5). This deviates from spec 6.6 by mechanism, not by effect.
- **Product listing** in the wholesale app uses `/store/products` scoped by the wholesale publishable key. The starter's search UI is removed (tens of SKUs).
- **i18n library: `next-intl` 4.16.2.** It supports Next 16 App Router, has a "without i18n routing" mode that keeps the existing `/[countryCode]/...` URLs and reads the `_medusa_locale` cookie like the retail site, and gives compile-time checked message keys. Locales `en-US`, `en-CA`, `fr-CA`; English copy only at launch; `x-medusa-locale` is sent to the backend as `apps/storefront/src/lib/config.ts` does.
- **Ids by metadata handle:** sales channel `metadata.handle = "wholesale"`, customer group `metadata.handle = "wholesale-approved"`. The price list has no metadata, so it is identified by its `customer.groups.id` rule pointing at that group. The publishable key is identified by its link to the wholesale channel. Names are never the identity.
- **Release script:** `apps/backend/src/migration-scripts/release-2026-12-01-wholesale-setup.ts`, delegating to `src/scripts/wholesale-setup.ts` like `release-2026-11-06-returns-setup.ts` does. Idempotent, and CI's "Migrate again (must be a no-op)" step proves it does not run twice.
- **Not ported from the starter** (security and scope): `POST /store/companies` (self-signup that skips the application), `DELETE /store/companies/:id`, store and admin employee create/update/delete routes, admin `customer-group` routes (the 1:1 company-group link is left unset), `/store/free-shipping`. Employee mutation is deferred until team logins are taken on, because new employees would not be added to the shared group.
- **Quotes sequencing:** in 1b only approved companies can create quotes; the storefront "Request a quote" stays hidden; the store accept route refuses with a clear error. Paid acceptance (Payment Element on the draft order's payment collection) is phase 2. Quotes cannot go live before that.
- **Pausing standing orders on suspend** is phase 3; there is nothing to pause yet, so the suspend workflow has no placeholder step.
- **Production launches with an empty wholesale catalog.** The case-pack seed is phase 2. Approved accounts see "Catalog coming soon". Staging needs a hand-made test product for the end-to-end order check (Task 14).
- **Flight codes need no rule change.** `flight-credit.ts` creates a `standard` promotion with no rules (no sales channel or customer rule), so any channel can redeem it. Task 7 pins that with a test, so a future rule cannot silently break the `/cafes` promise.

## Review Focus

The input classes the spec implies but no feature task exercises on its own. Each is pinned by a test in the task named.

1. **A buyer approving themselves through the API** (company update with `status`, `tax_exempt`, `notes` or `approved_by`). Expected: 400, status unchanged. Pinned in Task 2.
2. **A company suspended or rejected while its customer is signed in with a cart already holding wholesale items.** Expected: group membership gone, prices fall back to MSRP, completing that cart is refused. Pinned in Tasks 4 and 5.
3. **A retail customer who also applies for wholesale.** Expected: no second customer, retail orders still get retail emails and Flight codes, and a wholesale order never makes a later retail order look like "not the first order" in Klaviyo. Pinned in Tasks 4 and 7.
4. **The same person submitting the application twice** (double click, retry, re-apply after a page reload). Expected: one company, one employee, one customer, no error page. Pinned in Task 4.
5. **A bad resale certificate** (over 4 MB, wrong type, not base64) or an admin deleting a company that is approved. Expected: 400 with nothing stored; deleted companies drop out of the shared group. Pinned in Task 4.

---

## File structure

Backend (`apps/backend/src`):

| Path | Responsibility |
| --- | --- |
| `modules/{company,quote,approval}/` | Ported modules. `company` gains the application fields (Task 2). |
| `links/*.ts`, `types/`, `utils/{check-spending-limit,get-cart-approval-status}.ts` | Ported links, DTO types, helpers. |
| `utils/wholesale.ts` | Constants (statuses, handles, event names), `currencyForCountry`, `isWholesaleChannel`, `isWholesaleOrder`. Pure. |
| `utils/wholesale-gate.ts` | Pure decisions: cart access, payment captured, fulfillment. |
| `utils/company-status.ts` | Pure transition table. |
| `utils/resale-certificate-input.ts` | Pure decode and validation of the uploaded certificate. |
| `utils/wholesale-events.ts` | Pure Klaviyo payload builders for the new events. |
| `scripts/wholesale-setup.ts` | `planWholesaleSetup` (pure) and `setupWholesale`. |
| `workflows/wholesale/` | Application, approve, reject, suspend, reinstate workflows and their steps. |
| `workflows/hooks/` | Starter hooks. The three `validate-*` files gain the wholesale gate. |
| `api/store/wholesale/applications/`, `api/admin/companies/[id]/{approve,reject,suspend,reinstate,resale-certificate}/`, `api/admin/orders/` | New routes and middleware. |
| `subscribers/wholesale-*.ts`, `klaviyo-wholesale-order-placed.ts` | New event subscribers. |
| `admin/` | Ported admin UI (companies, quotes, approvals). |

Storefronts: `apps/wholesale/` (new), `apps/storefront/` (touchpoints only). Infra: `apps/wholesale/Dockerfile`, `infra/`, `scripts/smoke-test.mjs`, `.github/workflows/ci.yml`, `docs/staging.md`.

---

### Task 1: Port the company, quote and approval modules with the upstream security fixes

**Files:**
- Create (copied from the starter at `1c34501`, then adapted): `apps/backend/src/modules/{company,quote,approval}/**`, `src/types/{company,quote,approval}/**` and `src/types/index.ts`, `src/links/{approval-company,cart-approval-status,cart-approvals,company-approval-setting,company-carts,company-customer-group,employee-customer,order-company,quote-links}.ts` (use the starter's actual file names), `src/workflows/{approval,company,employee,hooks,order,quote}/**`, `src/utils/{check-spending-limit,get-cart-approval-status}.ts`, `src/api/store/{approvals,carts,companies,quotes}/**`, `src/api/admin/{approvals,companies,quotes}/**`, `src/api/middlewares/{ensure-company-access,ensure-cart-owner}.ts`
- Create: `src/workflows/company/workflows/register-company.ts` (from PR #64), `src/workflows/hooks/__tests__/hook-registry.unit.spec.ts`
- Create: `integration-tests/utils/{admin,seeder,store}.ts` (starter versions with the PR #63/#64 `createStoreUser({ api, storeHeaders, email })` change), `integration-tests/utils/company.ts`, `integration-tests/http/companies/companies.spec.ts`, `integration-tests/http/quotes/quotes.spec.ts`, `integration-tests/http/admin/quotes/quotes.spec.ts`
- Modify: `apps/backend/medusa-config.ts` (register the three modules), `apps/backend/src/api/middlewares.ts` (merge the starter's route arrays), `apps/backend/jest.config.js` (`testMatch` for http becomes `**/integration-tests/http/**/*.spec.[jt]s` so nested folders run)
- Do not copy: anything listed under "Do not port" in Global Constraints, the starter's `free-shipping`, `search` routes, `types/shipping-options`, the store routes listed under "Not ported" in the decisions section, the admin `customer-group` and employee mutation routes.

**Interfaces:**
- Produces:
  - `COMPANY_MODULE = "company"`, `QUOTE_MODULE = "quote"`, `APPROVAL_MODULE = "approval"` from each module's `index.ts`.
  - `registerCompanyWorkflow` (id `register-company`): input `{ company: ModuleCreateCompany; customerId: string }`, output `{ companies: ModuleCompany[]; founder: ModuleEmployee }`. It creates the company, then an admin employee linked to the customer.
  - `getCompanyMembership(req: AuthenticatedMedusaRequest): Promise<{ company_id: string; is_admin: boolean } | undefined>` and `ensureCompanyAccess(adminRequired = false)` (middleware, responds 403 `{ message: "Forbidden" }`), from PR #64.
  - `ensureCartOwner(req: AuthenticatedMedusaRequest, cartId: string): Promise<void>` (throws `MedusaError` NOT_FOUND) and the `ensureQuoteOwner` middleware inside `api/store/quotes/middlewares.ts`, from PR #63.
  - Test helper `createCompanyForCustomer({ container, customerId, data? }): Promise<ModuleCompany>` in `integration-tests/utils/company.ts`, running `registerCompanyWorkflow`.
  - A unit test that fails when any workflow hook is registered twice.

- [ ] **Step 1: Get the starter and the two PR diffs.**

```bash
export STARTER="$(mktemp -d)/b2b-starter"
git clone --filter=blob:none https://github.com/medusajs/b2b-starter "$STARTER" && git -C "$STARTER" checkout 1c34501
gh pr diff 64 -R medusajs/b2b-starter > "$STARTER/pr64.diff"
gh pr diff 63 -R medusajs/b2b-starter > "$STARTER/pr63.diff"
```

- [ ] **Step 2: Write the failing hook-registry test** at `apps/backend/src/workflows/hooks/__tests__/hook-registry.unit.spec.ts`. It walks every `.ts` file under `src` (skipping `__tests__`), matches `/\b(\w+)\.hooks\.(\w+)\(/g`, and asserts each `workflow.hook` pair appears once:

```ts
it("registers each workflow hook at most once", () => {
  const seen = new Map<string, string>()
  const duplicates: string[] = []
  for (const file of sourceFiles(SRC_DIR)) {
    for (const [, workflow, hook] of readFileSync(file, "utf8").matchAll(/\b(\w+)\.hooks\.(\w+)\(/g)) {
      const key = `${workflow}.${hook}`
      if (seen.has(key)) duplicates.push(`${key}: ${seen.get(key)} and ${file}`)
      seen.set(key, file)
    }
  }
  expect(duplicates).toEqual([])
})

it("registers the three cart validate hooks the wholesale gate extends", () => {
  // collected as above
  expect([...seen.keys()]).toEqual(expect.arrayContaining([
    "addToCartWorkflow.validate", "updateCartWorkflow.validate", "completeCartWorkflow.validate",
  ]))
})
```

Run: `cd apps/backend && pnpm run test:unit -- src/workflows/hooks/__tests__/hook-registry.unit.spec.ts`
Expected: the second test FAILS (hooks not yet ported); the first passes trivially.

- [ ] **Step 3: Port the integration tests and utils first.**
  - Copy the starter's `integration-tests/{utils,http}` and apply the test hunks of `pr63.diff` and `pr64.diff`.
  - `POST /store/companies` is not ported, so wherever the starter tests create a company through it, use `createCompanyForCustomer`. The customer id comes from `createStoreUser`'s returned `customer.id`.
  - Delete the `console.log` lines upstream left in the companies spec.
  - The ported cases to keep, by name: `denies access to a company outside the customer's membership` (assertions from PR #64: other customer gets 403 on GET and POST of another company, 404 on probing an employee through the wrong company, the owner gets 200) and `enforces quote and source cart ownership across customers` (PR #63: 404 for a non-owner on create-from-cart, preview, accept, reject and messages; 200 for the owner). Drop the cases that exercised `POST /store/companies` and `DELETE`.
  - Update `jest.config.js` `testMatch` as listed above.

- [ ] **Step 4: Run the integration tests to confirm they fail.**

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/companies integration-tests/http/quotes`
Expected: FAIL (modules and routes do not exist; `Cannot find module`).

- [ ] **Step 5: Port the source.**
  - Copy the trees listed under Files. Reformat to repo style with `pnpm exec prettier --no-semi --write` on the copied directories only. Replace imports from the `@medusajs/framework` root with `@medusajs/framework/http` (as `src/api/middlewares.ts` does) and keep `@medusajs/framework/utils`, `/workflows-sdk`, `/types`.
  - Apply the source hunks of PR #64: delete `middlewares/ensure-role.ts`; add `ensure-company-access.ts`; use `ensureCompanyAccess()` / `ensureCompanyAccess(true)` on the company routes; scope the employee queries by `company_id`; add `ensureCompanyAdmin` and the ownership fields to the store approvals middleware; use `req.validatedBody` (not `req.body`) in `POST /store/companies/:id`; add `StoreUpdateCompany` validation.
  - Apply the source hunks of PR #63: add `ensure-cart-owner.ts`, call it in `POST /store/quotes`, and add `ensureQuoteOwner` to the `GET/POST /store/quotes/:id*` routes.
  - Add `register-company.ts` from PR #64 as-is. Leave out the routes listed under "Not ported".
  - Merge the starter's `adminMiddlewares` and `storeMiddlewares` arrays into the `routes` of `apps/backend/src/api/middlewares.ts`, after the existing entries. Add the starter's two `allowFields` entries (`/store/customers/me` with `employee`, and `/store/carts` with `company`, `company.approval_settings`, `approvals`, `approval_status`).
  - Register `{ resolve: "./src/modules/company" }`, `{ resolve: "./src/modules/quote" }`, `{ resolve: "./src/modules/approval" }` in the `modules` array of `medusa-config.ts`.
  - Keep the starter's module migrations unchanged; they create the tables on a fresh database.

- [ ] **Step 6: Run everything.**

Run:
```bash
cd apps/backend && pnpm run test:unit -- src/workflows/hooks/__tests__/hook-registry.unit.spec.ts
pnpm run test:integration:http -- integration-tests/http/companies integration-tests/http/quotes integration-tests/http/admin
pnpm run lint && pnpm run typecheck
```
Expected: unit PASS (2 tests); integration PASS (the ported cases); lint and typecheck clean. Fix lint by correcting the code, never by disabling rules.

- [ ] **Step 7: Commit.**

```bash
git add apps/backend
git commit -m "feat(backend): port company, quote and approval modules with upstream security fixes" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Company application fields and shared wholesale helpers

**Files:**
- Modify: `apps/backend/src/modules/company/models/company.ts`, `src/types/company/module.ts` (`ModuleCompany`, `ModuleCreateCompany`, `ModuleUpdateCompany` gain the fields), `src/api/store/companies/query-config.ts`, `src/api/admin/companies/query-config.ts`, `src/api/admin/companies/validators.ts` (list filter `status`)
- Create: `src/modules/company/migrations/Migration<timestamp>.ts` (generated), `src/utils/wholesale.ts`, `src/utils/__tests__/wholesale.unit.spec.ts`, `integration-tests/http/companies/company-fields.spec.ts`

**Interfaces:**
- Produces from `src/utils/wholesale.ts`:
  - `COMPANY_STATUSES = ["pending", "approved", "rejected", "suspended"] as const`, `type CompanyStatus`
  - `BUSINESS_TYPES = ["cafe", "shop", "other"] as const`, `type BusinessType`
  - `WHOLESALE_CHANNEL_HANDLE = "wholesale"`, `WHOLESALE_GROUP_HANDLE = "wholesale-approved"`, `WHOLESALE_CHANNEL_NAME = "Wholesale"`, `WHOLESALE_GROUP_NAME = "Wholesale – approved"`
  - `WholesaleEvents = { ApplicationSubmitted: "company.application_submitted", Approved: "company.approved", Rejected: "company.rejected", Suspended: "company.suspended", Reinstated: "company.reinstated" } as const`
  - `currencyForCountry(country: string): "usd" | "cad"` (case-insensitive; throws `MedusaError` INVALID_DATA for anything else)
  - `type SalesChannelLike = { metadata?: Record<string, unknown> | null } | null | undefined`
  - `isWholesaleChannel(channel: SalesChannelLike): boolean`, `isWholesaleOrder(order: { sales_channel?: SalesChannelLike } | null | undefined): boolean`
- Consumes: Task 1 modules and `createCompanyForCustomer`.

- [ ] **Step 1: Write the failing unit test** `src/utils/__tests__/wholesale.unit.spec.ts`:

```ts
it("lists the statuses and business types in spec order", () => {
  expect(COMPANY_STATUSES).toEqual(["pending", "approved", "rejected", "suspended"])
  expect(BUSINESS_TYPES).toEqual(["cafe", "shop", "other"])
})
it("locks currency to country", () => {
  expect(currencyForCountry("US")).toBe("usd")
  expect(currencyForCountry("ca")).toBe("cad")
  expect(() => currencyForCountry("fr")).toThrow()
})
it("identifies the wholesale channel by metadata handle, never by name", () => {
  expect(isWholesaleChannel({ metadata: { handle: "wholesale" } })).toBe(true)
  expect(isWholesaleChannel({ metadata: { handle: "default" }, name: "Wholesale" } as never)).toBe(false)
  expect(isWholesaleChannel(null)).toBe(false)
  expect(isWholesaleOrder({ sales_channel: { metadata: { handle: "wholesale" } } })).toBe(true)
  expect(isWholesaleOrder({})).toBe(false)
})
```

Run: `cd apps/backend && pnpm run test:unit -- src/utils/__tests__/wholesale.unit.spec.ts`
Expected: FAIL (`Cannot find module '../wholesale'`).

- [ ] **Step 2: Write the failing integration test** `integration-tests/http/companies/company-fields.spec.ts` (same bootstrap as the ported companies spec). Cases:

```ts
it("creates companies as pending with tax_exempt false", async () => {
  expect(company).toMatchObject({ status: "pending", tax_exempt: false, approved_at: null, approved_by: null })
})
it("rejects buyer updates that touch status, tax_exempt, notes or approved_by", async () => {
  for (const body of [{ status: "approved" }, { tax_exempt: true }, { notes: "x" }, { approved_by: "usr_1" }]) {
    await expect(api.post(`/store/companies/${company.id}`, body, buyerHeaders))
      .rejects.toMatchObject({ response: { status: 400 } })
  }
  const { data } = await api.get(`/store/companies/${company.id}`, buyerHeaders)
  expect(data.company.status).toEqual("pending")
})
it("shows the buyer status, business_type and tax_exempt but never notes or approved_by", async () => {
  expect(data.company).toMatchObject({ status: "pending" })
  expect(data.company).not.toHaveProperty("notes")
  expect(data.company).not.toHaveProperty("approved_by")
})
it("lets an admin filter companies by status", async () => {
  const res = await api.get("/admin/companies?status=pending", adminHeaders)
  expect(res.data.companies.map((c) => c.id)).toContain(company.id)
})
```

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/companies/company-fields.spec.ts`
Expected: FAIL (no `status` field).

- [ ] **Step 3: Add the fields to `models/company.ts`:**
  - `status: model.enum(["pending", "approved", "rejected", "suspended"]).default("pending")`
  - `business_type: model.enum(["cafe", "shop", "other"]).nullable()`
  - `website_or_social`, `expected_monthly_volume`, `us_ein`, `ca_gst_hst_number`, `resale_certificate_file_id`, `approved_by`, `notes`: `model.text().nullable()`
  - `tax_exempt: model.boolean().default(false)`
  - `approved_at: model.dateTime().nullable()`

  Add `src/utils/wholesale.ts` as specified in Interfaces. Extend the TS types in `types/company/module.ts`. Store query config fields gain `status`, `business_type`, `tax_exempt` only. Admin query config gains every new field. The buyer validators (`.strict()`) stay unchanged, which is what rejects the self-approval attempts.

- [ ] **Step 4: Generate the migration.** Run `cd apps/backend && pnpm exec medusa db:generate company`. The ported module ships snapshots named after upstream databases (`.snapshot-b2b-debug.json`). If the generated migration recreates existing tables, delete it, copy the newest upstream snapshot to `src/modules/company/migrations/.snapshot-<your local database name>.json`, and generate again. The result must contain only `alter table "company" add column ...` statements. Never edit the upstream migrations.

- [ ] **Step 5: Run the tests.**

Run: `cd apps/backend && pnpm run test:unit -- src/utils/__tests__/wholesale.unit.spec.ts && pnpm run test:integration:http -- integration-tests/http/companies && pnpm run typecheck`
Expected: unit 3 passed; integration PASS (ported cases plus 4 new); typecheck clean.

- [ ] **Step 6: Commit.**

```bash
git add apps/backend
git commit -m "feat(backend): add wholesale application fields to company" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Wholesale setup release script

**Files:**
- Create: `apps/backend/src/scripts/wholesale-setup.ts`, `apps/backend/src/migration-scripts/release-2026-12-01-wholesale-setup.ts`, `apps/backend/src/scripts/__tests__/wholesale-setup.unit.spec.ts`, `apps/backend/integration-tests/http/wholesale/setup.spec.ts`
- Modify: `.github/workflows/ci.yml` (job `e2e` env gains `WHOLESALE_PUBLISHABLE_KEY: pk_ci_0000000000000000000000000000000000000000000000000000000000000002`)

**Interfaces:**
- Consumes: `WHOLESALE_*` constants (Task 2).
- Produces:
  - `type WholesaleSetupState = { channel: { id: string; hasPublishableKey: boolean; hasStockLocation: boolean } | null; group: { id: string; hasPriceList: boolean } | null }`
  - `type WholesaleSetupPlan = { createChannel: boolean; createKey: boolean; linkStockLocation: boolean; createGroup: boolean; createPriceList: boolean }`
  - `planWholesaleSetup(state: WholesaleSetupState): WholesaleSetupPlan` (pure)
  - `type WholesaleSetupResult = { salesChannelId: string; publishableKeyId: string; customerGroupId: string; priceListId: string; created: string[] }`
  - `setupWholesale(container: MedusaContainer): Promise<WholesaleSetupResult>`

- [ ] **Step 1: Write the failing unit test** `src/scripts/__tests__/wholesale-setup.unit.spec.ts`:

```ts
it("plans everything on a database with no wholesale records", () => {
  expect(planWholesaleSetup({ channel: null, group: null })).toEqual({
    createChannel: true, createKey: true, linkStockLocation: true, createGroup: true, createPriceList: true,
  })
})
it("plans nothing when everything exists", () => {
  expect(planWholesaleSetup({
    channel: { id: "sc_1", hasPublishableKey: true, hasStockLocation: true },
    group: { id: "cusgroup_1", hasPriceList: true },
  })).toEqual({ createChannel: false, createKey: false, linkStockLocation: false, createGroup: false, createPriceList: false })
})
it("fills only the missing pieces", () => {
  expect(planWholesaleSetup({
    channel: { id: "sc_1", hasPublishableKey: false, hasStockLocation: true },
    group: { id: "cusgroup_1", hasPriceList: false },
  })).toMatchObject({ createChannel: false, createKey: true, linkStockLocation: false, createGroup: false, createPriceList: true })
})
it("creates the price list whenever the group is created", () => {
  expect(planWholesaleSetup({ channel: null, group: null }).createPriceList).toBe(true)
})
```

Run: `cd apps/backend && pnpm run test:unit -- src/scripts/__tests__/wholesale-setup.unit.spec.ts`
Expected: FAIL (`Cannot find module '../wholesale-setup'`).

- [ ] **Step 2: Write the failing integration test** `integration-tests/http/wholesale/setup.spec.ts`. The suite first creates a stock location named `North America Warehouse` through `POST /admin/stock-locations`, then:

```ts
it("creates the channel, key, group and an empty price list once", async () => {
  const first = await setupWholesale(getContainer())
  expect(first.created.sort()).toEqual(["channel", "group", "key", "price_list", "stock_location_link"])
  // channel: metadata handle "wholesale", name "Wholesale"; group: handle "wholesale-approved", name "Wholesale – approved"
  // price list: active, rules["customer.groups.id"] contains first.customerGroupId, zero prices
  // key: type publishable, linked to exactly the wholesale channel
})
it("changes nothing on a second run", async () => {
  const again = await setupWholesale(getContainer())
  expect(again.created).toEqual([])
  expect(again.salesChannelId).toEqual(first.salesChannelId)
  // still exactly one channel, group, price list and wholesale key
})
it("leaves the retail sales channel and its key untouched", ...)
it("sets the key token from WHOLESALE_PUBLISHABLE_KEY when it starts with pk_", async () => {
  // run with process.env.WHOLESALE_PUBLISHABLE_KEY = "pk_test_wholesale"; the new key's token equals it
})
```

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/wholesale/setup.spec.ts`
Expected: FAIL (module missing).

- [ ] **Step 3: Implement `src/scripts/wholesale-setup.ts`.**
  - Read state with `query.graph`. Find channel and group by `metadata.handle` over the full (small) lists in JS; the price list by `rules["customer.groups.id"]` containing the group id; the key by its link to the channel (`api_key` with `sales_channels.id`).
  - Create with core-flows: `createSalesChannelsWorkflow` (name "Wholesale", metadata `{ handle }`), `createApiKeysWorkflow` (type `publishable`), `linkSalesChannelsToApiKeyWorkflow`, `linkSalesChannelsToStockLocationWorkflow` (stock location named `North America Warehouse`; log a warning and skip when absent), `createCustomerGroupsWorkflow` (name "Wholesale – approved", metadata `{ handle }`), `createPriceListsWorkflow` (`price_lists_data: [{ title: "Wholesale prices", description: ..., status: "active", rules: { "customer.groups.id": [groupId] }, prices: [] }]`).
  - If `WHOLESALE_PUBLISHABLE_KEY` starts with `pk_`, set it as the new key's token the way `initial-data-seed.ts` does (direct `pg("api_key")` update of `token` and `redacted`). That is the one place raw SQL is acceptable, as there.
  - `release-2026-12-01-wholesale-setup.ts` default-exports `async function releaseWholesaleSetup({ container })` calling `setupWholesale(container)`.

- [ ] **Step 4: Run the tests.**

Run: `cd apps/backend && pnpm run test:unit -- src/scripts/__tests__/wholesale-setup.unit.spec.ts && pnpm run test:integration:http -- integration-tests/http/wholesale/setup.spec.ts`
Expected: unit 4 passed; integration 4 passed.

- [ ] **Step 5: Check the migration path end to end** against a fresh local database (`pnpm infra:up` at the repo root; set `DATABASE_URL` to a new empty database; never a database you want to keep).

Run:
```bash
cd apps/backend
pnpm exec medusa db:migrate 2>&1 | tee /tmp/migrate1.log
pnpm exec medusa db:migrate 2>&1 | tee /tmp/migrate2.log
grep -c "Running migration script /" /tmp/migrate2.log
```
Expected: first run logs `release-2026-12-01-wholesale-setup`; the count on the second run is `0`.

- [ ] **Step 6: Commit.**

```bash
git add apps/backend .github/workflows/ci.yml
git commit -m "feat(backend): add idempotent wholesale setup release script" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Application, approval, rejection, suspension and reinstatement

**Files:**
- Create: `apps/backend/src/utils/company-status.ts`, `src/utils/resale-certificate-input.ts`, `src/workflows/wholesale/{submit-wholesale-application,approve-company,reject-company,suspend-company,reinstate-company}.ts`, `src/workflows/wholesale/steps/{resolve-wholesale-group,sync-group-membership,upload-resale-certificate,set-company-status}.ts`, `src/api/store/wholesale/applications/{route,validators}.ts`, `src/api/store/wholesale/middlewares.ts`, `src/api/admin/companies/[id]/{approve,reject,suspend,reinstate}/route.ts`, `src/api/admin/companies/[id]/resale-certificate/route.ts`
- Create tests: `src/utils/__tests__/{company-status,resale-certificate-input}.unit.spec.ts`, `integration-tests/utils/wholesale-world.ts`, `integration-tests/http/wholesale/{application,approval}.spec.ts`
- Modify: `src/api/admin/companies/middlewares.ts` (validators for the new bodies), `src/api/admin/companies/[id]/route.ts` (`DELETE` removes group membership first), `src/api/middlewares.ts` (mount the new middleware arrays)

**Interfaces:**
- Consumes: `registerCompanyWorkflow` (Task 1), `WholesaleEvents`, `currencyForCountry`, handles (Task 2), `setupWholesale` (Task 3), core-flows `createCustomerAccountWorkflow`, `linkCustomersToCustomerGroupWorkflow`, `emitEventStep`.
- Produces:
  - `canTransition(from: CompanyStatus, to: CompanyStatus): boolean`. Table: `pending` to `approved|rejected`; `approved` to `suspended|rejected`; `suspended` to `approved|rejected`; `rejected` to `approved`. Everything else false.
  - `decodeResaleCertificate(input: { filename: string; mime_type: string; content_base64: string }): { filename: string; mimeType: "application/pdf" | "image/jpeg" | "image/png"; data: Buffer; size: number }` (limit 4 MB decoded; raw canonical base64 only; throws `MedusaError` INVALID_DATA). Mirrors `decodePhoto` in `utils/order-help-input.ts`.
  - `type WholesaleApplicationInput = { auth_identity_id: string; customer_id?: string; customer: { email: string; first_name: string; last_name: string; phone?: string | null }; company: { name: string; business_type: BusinessType; country: "us" | "ca"; address: string; city: string; state: string; zip: string; phone?: string | null; website_or_social: string; expected_monthly_volume: string; us_ein?: string | null; ca_gst_hst_number?: string | null }; resale_certificate?: { filename: string; mime_type: string; content_base64: string } }`
  - `submitWholesaleApplicationWorkflow`: output `{ company: ModuleCompany; customer_id: string; created_customer: boolean; already_applied: boolean }`.
  - `approveCompanyWorkflow` input `{ company_id: string; approved_by: string; tax_exempt?: boolean; notes?: string }`; `rejectCompanyWorkflow` input `{ company_id: string; rejected_by: string; reason?: string }`; `suspendCompanyWorkflow` input `{ company_id: string; suspended_by: string; reason?: string }`; `reinstateCompanyWorkflow` input `{ company_id: string; reinstated_by: string }`. Each outputs the updated `ModuleCompany`.
  - Events: `emitEventStep` with `{ id: company_id }` for each `WholesaleEvents` name.
  - Routes: `POST /store/wholesale/applications` (201 `{ company }`, 400 invalid input), `POST /admin/companies/:id/{approve,reject,suspend,reinstate}` (body fields optional as in the workflow inputs; 400 on an illegal transition), `GET /admin/companies/:id/resale-certificate` (streams the private file).
  - `buildWholesaleWorld({ api, adminHeaders, container })` in `integration-tests/utils/wholesale-world.ts` returning `{ regionId; retail: { channelId; headers; variantId }; wholesale: { channelId; groupId; priceListId; headers; variantId; shippingOptionId } }`. It creates a USD region with `pp_system_default`, a stock location, a flat shipping option, a retail channel and key, runs the real `setupWholesale`, creates one product per channel (MSRP `100`), and puts a `73.17` USD price on the price list through `POST /admin/price-lists/:id/prices/batch`. Companion helpers `registerBuyer({ api, headers, email }): Promise<{ customerId: string; token: string }>` and `applyForWholesale({ api, headers, token, overrides? })`.

- [ ] **Step 1: Write the failing unit tests.**

```ts
// company-status.unit.spec.ts
it.each([
  ["pending", "approved", true], ["pending", "rejected", true], ["pending", "suspended", false],
  ["approved", "suspended", true], ["approved", "rejected", true], ["approved", "approved", false],
  ["suspended", "approved", true], ["suspended", "rejected", true],
  ["rejected", "approved", true], ["rejected", "suspended", false],
])("canTransition(%s, %s) is %s", (from, to, expected) => {
  expect(canTransition(from as CompanyStatus, to as CompanyStatus)).toBe(expected)
})

// resale-certificate-input.unit.spec.ts
it("accepts a small PDF and normalises the filename", ...)            // pdf, png, jpeg accepted
it("rejects a mime type outside pdf, png and jpeg", ...)             // image/gif, text/html -> INVALID_DATA
it("rejects content over 4 MB before decoding", ...)                 // 4 MB + 1 byte
it("rejects data URLs and non-canonical base64", ...)                // "data:application/pdf;base64,..." and "abc"
it("strips path traversal from the filename", ...)                   // "../../etc/passwd.pdf" -> safe name ending .pdf
```

Run: `cd apps/backend && pnpm run test:unit -- src/utils/__tests__/company-status.unit.spec.ts src/utils/__tests__/resale-certificate-input.unit.spec.ts`
Expected: FAIL (modules missing).

- [ ] **Step 2: Write the failing integration tests.**

`wholesale/application.spec.ts` (a `beforeEach` builds the world, registers a buyer):

```ts
it("creates a pending company, an admin employee and a customer tagged signup_channel wholesale for a new applicant", ...)
  // register identity (no customer yet) -> POST /store/wholesale/applications -> 201
  // company.status "pending", currency_code "usd" for country "us"; employees[0].is_admin true, spending_limit 0
  // customer.metadata.signup_channel === "wholesale"
it("attaches the company to an existing retail customer and creates no second customer", ...)
  // customer registered through the retail key first; apply with that customer's token
  // customers with that email: exactly 1; its metadata has no signup_channel
it("returns the same company when the customer applies twice", ...)
  // two POSTs -> same company.id; 1 company, 1 employee in the database
it("locks the currency to the country", ...)  // country "ca" -> "cad"
it("rejects an unknown country or business type with 400", ...)
it("rejects a resale certificate over 4 MB, with a bad type, or not base64, and stores nothing", ...)
  // 400 each; no company row, no file row
it("stores the resale certificate privately and streams it to admins only", ...)
  // admin GET /admin/companies/:id/resale-certificate -> 200 with the PDF content-type and Cache-Control private, no-store
  // the same path without admin auth -> 401; the file url is not under /static
it("never accepts a body email for an already signed-in customer", ...) // uses the customer's own email
```

`wholesale/approval.spec.ts`:

```ts
it("approve sets status, approved_by and approved_at and adds the customer to the Wholesale – approved group", ...)
it("shows the wholesale price only to an approved buyer", async () => {
  const url = `/store/products?region_id=${w.regionId}&fields=*variants.calculated_price`
  const anonymous = await api.get(url, w.wholesale.headers)
  expect(anonymous.data.products[0].variants[0].calculated_price).toMatchObject({ calculated_amount: 100, original_amount: 100 })
  expect(JSON.stringify(anonymous.data)).not.toContain("73.17")
  // pending buyer (bearer token, not yet approved): same assertions
  // after approval: calculated_amount 73.17, original_amount 100
})
it("never leaks the wholesale amount to anonymous callers through extra fields", ...)
  // fields=*variants.prices, *variants.price_set, +variants.calculated_price: either 400 or no "73.17" in the body
it("suspend removes the group membership and reinstate restores it", ...)
it("rejecting an approved company removes the group membership too", ...)
it("refuses illegal transitions with 400", ...)   // approve twice; reinstate a pending company
it("deleting a company from the admin drops its customers from the shared group", ...)
it("emits company.approved, company.rejected, company.suspended and company.reinstated", ...) // via the test event bus spy
```

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/wholesale/application.spec.ts integration-tests/http/wholesale/approval.spec.ts`
Expected: FAIL (routes and workflows missing; 404).

- [ ] **Step 3: Implement the pure helpers** `company-status.ts` and `resale-certificate-input.ts` (copy the structure of `utils/order-help-input.ts`: `BASE64_PATTERN`, `decodedSizeOf`, filename sanitising; allowed types pdf, png, jpeg; 4 MB). Run the Step 1 unit tests until they pass.

- [ ] **Step 4: Implement the workflows.**
  - Shared steps: `resolveWholesaleGroupStep()` (lists customer groups, picks the one whose `metadata.handle` is `WHOLESALE_GROUP_HANDLE`, throws if absent); `syncGroupMembershipStep` is replaced by composing `linkCustomersToCustomerGroupWorkflow.runAsStep({ input: { id: groupId, add | remove: customerIds } })` after a `listCompanyCustomerIdsStep` that queries `company` with `employees.customer.id`; `setCompanyStatusStep` (calls `updateCompaniesWorkflow` from the ported module, asserts `canTransition` first and throws `MedusaError.Types.NOT_ALLOWED` otherwise).
  - `approveCompanyWorkflow`: set `status = approved`, `approved_at`, `approved_by`, `tax_exempt` (when given), `notes` (when given); add every employee's customer to the group; emit `company.approved`. `rejectCompanyWorkflow`: set `rejected`, store `reason` in `notes`; remove from group (a no-op when never approved); emit `company.rejected`. `suspendCompanyWorkflow`: set `suspended`, remove from group, emit. `reinstateCompanyWorkflow`: allowed only from `suspended`; set `approved`, add to group, emit. Suspend and reject must work on a company with zero employees.
  - `submitWholesaleApplicationWorkflow`:
    1. If `customer_id` is set, load that customer; if it already has an employee, return its company with `already_applied: true` and stop (use `when`).
    2. Otherwise create the customer with `createCustomerAccountWorkflow.runAsStep({ authIdentityId, customerData: { email, first_name, last_name, phone, metadata: { signup_channel: "wholesale" } } })`.
    3. Upload the certificate (if any) with a step that stores it through `Modules.FILE` `createFiles({ access: "private" })` and deletes it in compensation (copy `uploadOrderHelpPhotosStep` from `workflows/create-order-help-request.ts`).
    4. `registerCompanyWorkflow.runAsStep` with the company fields, `status` left at its default, `currency_code = currencyForCountry(country)`, `email` from the customer, `resale_certificate_file_id`.
    5. Emit `company.application_submitted`.
- [ ] **Step 5: Implement the routes.**
  - `POST /store/wholesale/applications`: middleware `authenticate("customer", ["session", "bearer"], { allowUnregistered: true })`, `bodyParser: { sizeLimit: "8mb" }` (raised from the default so a 4 MB certificate fits as base64), `validateAndTransformBody(StoreWholesaleApplication)` with a zod schema (`.strict()`, `country: z.enum(["us", "ca"])`, `business_type: z.enum(BUSINESS_TYPES)`, string length caps, `content_base64` capped like `order-help/validators.ts`). The route passes `req.auth_context.auth_identity_id` and `req.auth_context.actor_id` (empty for a not-yet-customer identity) to the workflow.
  - Rate limit the application route: add `/store/wholesale/applications` to the `auth` tier in `getAuthRateLimitTier` in `src/api/middlewares.ts` (20 requests per 15 minutes per client), so the form cannot be used to flood the internal notification inbox. Add a case to `integration-tests/http/platform.spec.ts`: the 21st POST within the window returns 429.
  - Admin action routes call the matching workflow with `approved_by` and friends set from `req.auth_context.actor_id`; validators are `.strict()` zod objects.
  - `resale-certificate` route: copy `api/admin/order-help/[id]/photos/[fileId]/route.ts`, with content type from the stored extension (pdf, png, jpg), looking the file up through the company's `resale_certificate_file_id` (404 when null).
  - Admin `DELETE /admin/companies/:id`: call a small workflow that runs the group-removal steps, then the ported delete.
  - Mount the new middleware arrays in `src/api/middlewares.ts`.
- [ ] **Step 6: Run the tests.**

Run:
```bash
cd apps/backend
pnpm run test:unit -- src/utils/__tests__
pnpm run test:integration:http -- integration-tests/http/wholesale integration-tests/http/companies
pnpm run lint && pnpm run typecheck
```
Expected: all PASS. If "approved buyer sees 73.17" fails with MSRP only, the store products route is not putting the signed-in customer's groups in the pricing context: stop and report instead of working around it (the spec's price hiding depends on it).

- [ ] **Step 7: Commit.**

```bash
git add apps/backend
git commit -m "feat(backend): add wholesale application and approval workflows" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Server-side cart gate and fulfillment guard

**Files:**
- Create: `apps/backend/src/utils/wholesale-gate.ts`, `src/utils/__tests__/wholesale-gate.unit.spec.ts`, `src/workflows/hooks/assert-wholesale-access.ts`, `src/api/admin/orders/middlewares.ts`, `integration-tests/http/wholesale/{gate,fulfillment-guard}.spec.ts`
- Modify: `src/workflows/hooks/validate-add-to-cart.ts`, `validate-update-cart.ts`, `validate-cart-completion.ts` (each calls the gate first, then keeps its existing approval and spending-limit logic), `src/api/middlewares.ts` (mount the orders middleware), `integration-tests/utils/wholesale-world.ts` (add `placeWholesaleOrder`)

**Interfaces:**
- Consumes: `isWholesaleChannel`, `isWholesaleOrder`, `CompanyStatus` (Task 2); `buildWholesaleWorld` (Task 4).
- Produces:
  - `type GateCart = { sales_channel?: SalesChannelLike; customer_id?: string | null; customer?: { employee?: { company?: { status?: string | null } | null } | null } | null }`
  - `type GateDecision = { allowed: true } | { allowed: false; reason: "not_signed_in" | "no_company" | "company_not_approved"; message: string }`
  - `decideWholesaleCartAccess(cart: GateCart): GateDecision`
  - `type FulfillmentOrder = { sales_channel?: SalesChannelLike; payment_collections?: { status?: string | null }[] | null }`
  - `isPaymentCaptured(order: FulfillmentOrder): boolean` (true only when there is at least one payment collection and all have status `completed`)
  - `decideFulfillment(order: FulfillmentOrder): { allowed: true } | { allowed: false; message: string }` (retail always allowed; wholesale only when captured)
  - `assertWholesaleCartAccess(container: MedusaContainer, cartId: string): Promise<void>` (queries `["id", "customer_id", "sales_channel.id", "sales_channel.metadata", "customer.employee.company.status"]`, throws `MedusaError.Types.NOT_ALLOWED` with the decision message)
  - Gate messages (exact): `"Sign in to order from the wholesale site."`, `"Your account does not have a wholesale company yet. Apply for a wholesale account first."`, `"Your wholesale account is not approved."`. Fulfillment message: `"This wholesale order has not been paid yet, so it cannot be fulfilled."`

- [ ] **Step 1: Write the failing unit tests** `wholesale-gate.unit.spec.ts`:

```ts
const wholesale = { metadata: { handle: "wholesale" } }
it("allows any retail or channel-less cart", () => {
  expect(decideWholesaleCartAccess({ sales_channel: { metadata: { handle: "default" } } })).toEqual({ allowed: true })
  expect(decideWholesaleCartAccess({})).toEqual({ allowed: true })
})
it("blocks a wholesale cart with no signed-in customer", () => {
  expect(decideWholesaleCartAccess({ sales_channel: wholesale })).toMatchObject({ allowed: false, reason: "not_signed_in" })
})
it("blocks a signed-in customer with no company", () => {
  expect(decideWholesaleCartAccess({ sales_channel: wholesale, customer_id: "cus_1", customer: { employee: null } }))
    .toMatchObject({ allowed: false, reason: "no_company" })
})
it.each(["pending", "rejected", "suspended"])("blocks a %s company", (status) => {
  expect(decideWholesaleCartAccess(cartWith(status))).toMatchObject({ allowed: false, reason: "company_not_approved" })
})
it("allows an approved company", ...)
it("treats an unknown status as not approved", ...)  // fail closed
it("captured means every payment collection is completed", () => {
  expect(isPaymentCaptured({ payment_collections: [{ status: "completed" }] })).toBe(true)
  expect(isPaymentCaptured({ payment_collections: [{ status: "authorized" }] })).toBe(false)
  expect(isPaymentCaptured({ payment_collections: [] })).toBe(false)
  expect(isPaymentCaptured({})).toBe(false)
})
it("refuses to fulfill an unpaid wholesale order but never touches retail orders", ...)
```

Run: `cd apps/backend && pnpm run test:unit -- src/utils/__tests__/wholesale-gate.unit.spec.ts`
Expected: FAIL (module missing).

- [ ] **Step 2: Write the failing integration tests.**

`wholesale/gate.spec.ts`:

```ts
it("refuses add to cart for a pending company", async () => {
  await expect(api.post(`/store/carts/${cart.id}/line-items`, { variant_id: w.wholesale.variantId, quantity: 1 }, buyerHeaders))
    .rejects.toMatchObject({ response: { status: 400, data: { message: "Your wholesale account is not approved." } } })
})
it("refuses add to cart for a signed-out visitor on the wholesale channel", ...)  // "Sign in to order from the wholesale site."
it("lets an approved company add to cart and complete a cart", ...)
it("leaves retail carts unaffected for the same customer", ...)   // same bearer token, retail key and retail variant: add succeeds, even while pending
it("refuses to complete a cart whose company was suspended after items were added", ...)
it("refuses applying a promo code to a pending company's wholesale cart", ...) // updateCart gate
it("still blocks a pending cart through the starter's approval check order", ...) // approval-pending retail logic unchanged
```

`wholesale/fulfillment-guard.spec.ts`:

```ts
it("refuses to fulfill an authorized but uncaptured wholesale order", async () => {
  const order = await placeWholesaleOrder({ api, container, w, buyer })     // pp_system_default leaves the payment authorized
  await expect(api.post(`/admin/orders/${order.id}/fulfillments`, { items: [...] }, adminHeaders))
    .rejects.toMatchObject({ response: { status: 400, data: { message: "This wholesale order has not been paid yet, so it cannot be fulfilled." } } })
})
it("allows fulfillment once the payment is captured", ...)       // POST /admin/payments/:id/capture, then fulfill -> 200
it("does not interfere with retail order fulfillment", ...)
```

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/wholesale/gate.spec.ts integration-tests/http/wholesale/fulfillment-guard.spec.ts`
Expected: FAIL (no gate yet; pending add succeeds).

- [ ] **Step 3: Implement `wholesale-gate.ts`** (pure, fail closed: anything but `"approved"` is not approved) and `assert-wholesale-access.ts`. Put the one-handler warning in a comment at the top of `assert-wholesale-access.ts`.

- [ ] **Step 4: Edit the three existing hook files** so the first statement in each handler is `await assertWholesaleCartAccess(container, cart.id)`. Keep the rest of each file unchanged. Do not create any additional `*.hooks.validate(` registration. The hook-registry test from Task 1 must stay green.

- [ ] **Step 5: Implement the fulfillment guard.** `src/api/admin/orders/middlewares.ts` exports `adminOrdersMiddlewares: MiddlewareRoute[]` with `{ method: ["POST"], matcher: "/admin/orders/:id/fulfillments", middlewares: [guardWholesaleFulfillment] }`. The middleware queries the order (`sales_channel.metadata`, `payment_collections.status`), calls `decideFulfillment`, and responds with `MedusaError` NOT_ALLOWED (400) when refused. Mount it in `src/api/middlewares.ts`.

- [ ] **Step 6: Run the tests.**

Run: `cd apps/backend && pnpm run test:unit && pnpm run test:integration:http -- integration-tests/http/wholesale && pnpm run lint && pnpm run typecheck`
Expected: PASS. If `payment_collections.status` is not `completed` after capture with `pp_system_default`, read the value the test sees and adjust `isPaymentCaptured` to the real capture state (and its unit test), keeping "fail closed".

- [ ] **Step 7: Commit.**

```bash
git add apps/backend
git commit -m "feat(backend): gate wholesale carts to approved companies and guard unpaid fulfillment" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Quotes hardening

**Files:**
- Create: `apps/backend/src/workflows/quote/steps/validate-company-approved.ts`, `integration-tests/http/wholesale/quotes.spec.ts`
- Modify: `src/workflows/quote/workflows/create-request-for-quote.ts`, `src/workflows/quote/workflows/customer-accept-quote.ts`, `src/utils/wholesale.ts` (add `QUOTE_ACCEPTANCE_ENABLED = false`)

**Interfaces:**
- Consumes: `decideWholesaleCartAccess` and the gate messages (Task 5), `QUOTE_ACCEPTANCE_ENABLED`.
- Produces:
  - `validateCompanyApprovedStep({ customer_id: string })` (throws `MedusaError` NOT_ALLOWED `"Only approved wholesale companies can request a quote."`), first step of `createRequestForQuoteWorkflow`.
  - `refuseQuoteAcceptanceStep()` first step of `customerAcceptQuoteWorkflow`; throws NOT_ALLOWED `"Accepting quotes online is not available yet. Contact cafes@guiruimatcha.com."` while `QUOTE_ACCEPTANCE_ENABLED` is false.

- [ ] **Step 1: Write the failing tests** `wholesale/quotes.spec.ts`:

```ts
it("refuses a quote request from a pending company", ...)   // 400 "Only approved wholesale companies can request a quote."
it("lets an approved company request a quote from a cart", ...) // 200; quote.status "pending_merchant"
it("refuses to accept a quote and leaves its status unchanged", async () => {
  // admin sends the quote (pending_customer), then the owner POSTs /store/quotes/:id/accept
  await expect(api.post(`/store/quotes/${quote.id}/accept`, {}, buyerHeaders))
    .rejects.toMatchObject({ response: { status: 400, data: { message: expect.stringContaining("not available yet") } } })
  expect((await api.get(`/admin/quotes/${quote.id}`, adminHeaders)).data.quote.status).toEqual("pending_customer")
})
it("keeps quote ownership enforced for a second customer", ...)
```

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/wholesale/quotes.spec.ts`
Expected: FAIL.

- [ ] **Step 2: Implement the two steps** and place them first in the two workflows. The accept refusal must run before `updateQuotesWorkflow` so the status stays `pending_customer`. Add a comment on `QUOTE_ACCEPTANCE_ENABLED` that phase 2 replaces the refusal with a payment step (spec 6.6) and that quotes must not be exposed in the storefront before then.

- [ ] **Step 3: Run the tests.**

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/wholesale integration-tests/http/quotes integration-tests/http/admin && pnpm run typecheck`
Expected: PASS (the ported quote ownership and admin quote specs still pass).

- [ ] **Step 4: Commit.**

```bash
git add apps/backend
git commit -m "feat(backend): limit quotes to approved companies and refuse online acceptance for now" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Subscriber channel guards, new Klaviyo events and Flight credit

**Files:**
- Create: `apps/backend/src/utils/wholesale-events.ts`, `src/utils/__tests__/wholesale-events.unit.spec.ts`, `src/subscribers/{wholesale-application-submitted,wholesale-company-approved,wholesale-company-rejected,klaviyo-wholesale-order-placed}.ts`, `src/subscribers/__tests__/channel-guard.unit.spec.ts`, `integration-tests/http/wholesale/flight-credit.spec.ts`
- Modify: `src/utils/lifecycle-payloads.ts` (`orderQueryFields` gains `"sales_channel.id"`, `"sales_channel.metadata"`; `buildPasswordReset` gains an `audience`), `src/utils/flight-credit.ts` (extract the promotion payload), `src/utils/klaviyo.ts` (no change expected), and the 12 order subscribers: `flight-credit.ts`, `klaviyo-claim-created.ts`, `klaviyo-delivery-created.ts`, `klaviyo-exchange-created.ts`, `klaviyo-order-canceled.ts`, `klaviyo-order-help.ts`, `klaviyo-order-placed.ts`, `klaviyo-payment-refunded.ts`, `klaviyo-return-received.ts`, `klaviyo-return-requested.ts`, `klaviyo-review-events.ts`, `klaviyo-shipment-created.ts`; plus `klaviyo-customer-created.ts` and `klaviyo-password-reset.ts`
- Modify: `src/utils/__tests__/flight-credit.unit.spec.ts`, `src/utils/__tests__/lifecycle-payloads.unit.spec.ts`

**Interfaces:**
- Consumes: `isWholesaleOrder`, `WholesaleEvents` (Task 2); events emitted in Task 4.
- Produces:
  - `filterRetailOrders<T extends { sales_channel?: SalesChannelLike }>(orders: T[]): T[]` in `utils/wholesale.ts`.
  - `buildPasswordReset({ email, token, countryCode?, audience?: "retail" | "wholesale" })`: for `"wholesale"` the `ResetURL` is built from `WHOLESALE_URL` (`${WHOLESALE_URL}/${country}/reset-password?token=...`), and is omitted with a one-time warning when `WHOLESALE_URL` is unset. Default `"retail"` leaves current behaviour unchanged.
  - `buildFlightCreditPromotion(order: { id: string; email: string; currency_code: string }, amount: number, code: string)`: the exact object `flight-credit.ts` passes today as `promotionsData[0]`.
  - Klaviyo metric names and builders in `wholesale-events.ts` (all return `KlaviyoEventPayload`, `uniqueId` set so redelivery cannot duplicate):
    - `buildApplicationReceived(company, customer)`: metric `"Wholesale Application Received"`, profile = applicant, properties `CompanyName`, `BusinessType`, `Country`.
    - `buildApplicationInternalNotice(company, customer, notifyEmail)`: metric `"Wholesale Application Internal Notice"`, profile = `notifyEmail` (env `WHOLESALE_NOTIFY_EMAIL`, default `cafes@guiruimatcha.com`), properties include applicant contact, business details, `AdminURL` built from `MEDUSA_BACKEND_URL`.
    - `buildApplicationApproved(company, customer)`: `"Wholesale Application Approved"`, property `LoginURL` (wholesale host).
    - `buildApplicationRejected(company, customer)`: `"Wholesale Application Rejected"`, properties `Reason`, `FaireURL` (`FAIRE_DIRECT_URL` env, omitted when unset).
    - `buildWholesaleOrderPlaced(order, companyName)`: `"Wholesale Order Placed"`, properties `OrderId`, `DisplayId`, `CompanyName`, `Currency`, `Total`, `Items` (`ItemName`, `SKU`, `Quantity`), `AccountURL`; no retail review, help or product links.

- [ ] **Step 1: Write the failing unit tests.**

`wholesale-events.unit.spec.ts`: one test per builder asserting `metricName`, the profile email, that `uniqueId` is stable for the same input, that the rejected payload carries `FaireURL` when `FAIRE_DIRECT_URL` is set and omits it when not, and that `buildWholesaleOrderPlaced` output (JSON-stringified) contains neither `/review/` nor `/order/help/` nor the retail `STOREFRONT_URL`.

`lifecycle-payloads.unit.spec.ts` additions:

```ts
it("builds a wholesale reset link on the wholesale host", () => {
  process.env.WHOLESALE_URL = "https://wholesale.example.com"
  const payload = buildPasswordReset({ email: "a@b.co", token: "tok", countryCode: "ca", audience: "wholesale" })
  expect(payload.properties.ResetURL).toBe("https://wholesale.example.com/ca/reset-password?token=tok")
})
it("keeps the retail link when no audience is given", ...)
```

`flight-credit.unit.spec.ts` addition:

```ts
it("creates a promotion with no channel or customer rules, so the wholesale channel can redeem it", () => {
  const promotion = buildFlightCreditPromotion({ id: "order_1", email: "a@b.co", currency_code: "usd" }, 38, "FLIGHT-ABCD")
  expect(promotion).toMatchObject({ code: "FLIGHT-ABCD", type: "standard", status: "active", limit: 1 })
  expect(promotion).not.toHaveProperty("rules")
  expect(promotion.application_method).not.toHaveProperty("target_rules")
  expect(promotion.application_method).not.toHaveProperty("buy_rules")
})
```

`subscribers/__tests__/channel-guard.unit.spec.ts`:

```ts
it("guards every subscriber that reads an order", () => {
  // for each .ts in src/subscribers (not __tests__, not wholesale-* or klaviyo-wholesale-*):
  // if the source matches /entity: "order"|orderQueryFields/ it must contain "isWholesaleOrder("
  expect(unguarded).toEqual([])
})
it("skips wholesale customers in klaviyo-customer-created", () => { /* source contains signup_channel and "wholesale" */ })
it("mints no Flight code and sends no event for a wholesale order", async () => {
  // jest.mock core-flows createPromotionsWorkflow and ../utils/klaviyo; fake container whose query.graph returns an order
  // with sales_channel.metadata.handle "wholesale" and a Flight line item (reuse the fixture in flight-credit.unit.spec.ts)
  expect(run).not.toHaveBeenCalled()
  expect(dispatchKlaviyoEvent).not.toHaveBeenCalled()
})
it("still mints the Flight code for a retail order (control)", async () => { expect(run).toHaveBeenCalledTimes(1) })
it("does not send Placed Order for a wholesale order, and still does for a retail one (control)", ...)
it("ignores wholesale orders when deciding whether a retail order is the customer's first", () => {
  const retail = { id: "o2", created_at: "2026-12-02", sales_channel: { metadata: { handle: "default" } } }
  const wholesale = { id: "o1", created_at: "2026-12-01", sales_channel: { metadata: { handle: "wholesale" } } }
  expect(filterRetailOrders([wholesale, retail])).toEqual([retail])
})
```

Run: `cd apps/backend && pnpm run test:unit -- src/utils/__tests__ src/subscribers/__tests__`
Expected: FAIL (modules and guards missing).

- [ ] **Step 2: Write the failing integration test** `wholesale/flight-credit.spec.ts`: create a promotion with `buildFlightCreditPromotion(...)` through `createPromotionsWorkflow`, then apply `FLIGHT-ABCD` with `POST /store/carts/:id { promo_codes: ["FLIGHT-ABCD"] }` on an approved buyer's wholesale cart.
  - Expected: `cart.discount_total > 0` and the promotion appears in `cart.promotions`.
  - The cart currency must match the promotion's (USD); assert a CAD cart does not take the USD code, the same as retail.

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/wholesale/flight-credit.spec.ts`
Expected: FAIL (`buildFlightCreditPromotion` missing).

- [ ] **Step 3: Implement.**
  - Guards: after each subscriber loads its order, `if (isWholesaleOrder(order)) return`. For `flight-credit.ts` and `klaviyo-review-events.ts` (custom field lists) add `"sales_channel.id"`, `"sales_channel.metadata"` to their field lists. In `klaviyo-order-placed.ts`, add `sales_channel.metadata` to the same-email query and run `filterRetailOrders` before `isFirstOrder`.
  - `klaviyo-customer-created.ts`: query `metadata` and return early when `customer.metadata?.signup_channel === "wholesale"`.
  - `klaviyo-password-reset.ts`: query `customer` by `email` and `has_account: true` with `["id", "employee.company_id"]`; pass `audience: "wholesale"` when a company id exists, else `"retail"`.
  - `flight-credit.ts`: use `buildFlightCreditPromotion`.
  - New subscribers: `wholesale-application-submitted.ts` (event `company.application_submitted`; sends the received and the internal notice), `wholesale-company-approved.ts`, `wholesale-company-rejected.ts` (each loads the company with `employees.customer.email,first_name`), and `klaviyo-wholesale-order-placed.ts` (event `order.placed`; returns unless `isWholesaleOrder`; loads the company name through `customer.employee.company.name`). All use `dispatchKlaviyoEvent` and wrap work in try/catch with `logger.error`, like `klaviyo-customer-created.ts`.
- [ ] **Step 4: Run the tests.**

Run: `cd apps/backend && pnpm run test:unit && pnpm run test:integration:http -- integration-tests/http/wholesale && pnpm run lint && pnpm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add apps/backend
git commit -m "feat(backend): keep wholesale orders out of retail emails and add wholesale Klaviyo events" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Admin UI for applications, quotes and approvals

**Files:**
- Create (copied from the starter's `apps/backend/src/admin` and adapted): `apps/backend/src/admin/{components,hooks/api,lib/client.ts,lib/query-key-factory.ts,routes/companies,routes/quotes,routes/approvals,utils}/**`
- Create: `src/admin/lib/company-status.ts`, `src/admin/lib/__tests__/company-status.unit.spec.ts`, `src/admin/routes/companies/components/company-review-actions.tsx`
- Modify: `apps/backend/package.json` (via `pnpm add`)
- Do not copy: the employee create/update drawers and `employees-create-*`/`employees-update-*` components, `company-customer-group-drawer.tsx`, `company-create-drawer.tsx` (owners come from applications).

**Interfaces:**
- Consumes: the admin routes from Task 4 and the fields from Task 2.
- Produces:
  - `type ReviewAction = "approve" | "reject" | "suspend" | "reinstate"`
  - `availableActions(status: CompanyStatus): ReviewAction[]` (`pending` to approve, reject; `approved` to suspend, reject; `suspended` to reinstate, reject; `rejected` to approve)
  - `statusBadgeColor(status: CompanyStatus): "orange" | "green" | "red" | "grey"` (pending orange, approved green, rejected red, suspended grey)
  - `CompanyReviewActions` component: buttons for `availableActions`, a confirm prompt for each, an optional "mark tax exempt" checkbox and notes field on approve, a reason field on reject and suspend, and a "View resale certificate" link when `resale_certificate_file_id` is set.
  - The companies list gains a `status` filter and column, defaulting to showing pending applications first.

- [ ] **Step 1: Write the failing unit test** `src/admin/lib/__tests__/company-status.unit.spec.ts`:

```ts
it.each([
  ["pending", ["approve", "reject"]], ["approved", ["suspend", "reject"]],
  ["suspended", ["reinstate", "reject"]], ["rejected", ["approve"]],
])("offers the right actions for %s", (status, actions) => { expect(availableActions(status as CompanyStatus)).toEqual(actions) })
it("colours each status", () => {
  expect(statusBadgeColor("pending")).toBe("orange"); expect(statusBadgeColor("approved")).toBe("green")
  expect(statusBadgeColor("rejected")).toBe("red"); expect(statusBadgeColor("suspended")).toBe("grey")
})
```

Run: `cd apps/backend && pnpm run test:unit -- src/admin/lib/__tests__/company-status.unit.spec.ts`
Expected: FAIL (module missing).

- [ ] **Step 2: Implement `company-status.ts`** and run the test to PASS. Its action list must agree with `canTransition` from Task 4; import the `CompanyStatus` type from `src/utils/wholesale.ts` only (admin code must not import server-only modules).

- [ ] **Step 3: Add the admin dependencies** the ported UI needs, at versions that match the 1a admin peer set: `cd apps/backend && pnpm add @medusajs/js-sdk@2.23.1 @hookform/resolvers@<starter version> react-hook-form@<starter version>`, taking both versions from `$STARTER/apps/backend/package.json` (the starter already runs them on the 2.23 admin). Port the files, remove the excluded drawers and their imports, wire `CompanyReviewActions` into the company detail page and the actions menu, and add the status column and filter to the list.

- [ ] **Step 4: Build and check in a browser.**

Run: `cd apps/backend && pnpm run build && pnpm run lint && pnpm run typecheck`
Expected: build succeeds with the admin bundle.

Then run the backend locally (`pnpm run backend:dev` from the repo root with Postgres up, `pnpm exec medusa user -e admin@test.com -p supersecret` once) and, using the Playwright or Chrome DevTools MCP, open `http://localhost:9000/app/companies`. Seed one pending company through the application API, then check: the list shows it with an orange "pending" badge; the detail page shows the application fields; Approve asks for confirmation, then the badge turns green and Suspend and Reject appear; the resale certificate link opens the file for an admin. Take screenshots of the list and the detail page.

- [ ] **Step 5: Commit.**

```bash
git add apps/backend pnpm-lock.yaml
git commit -m "feat(admin): review wholesale applications and manage quotes and approvals" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Wholesale app scaffold, toolchain and i18n plumbing

**Files:**
- Create: `apps/wholesale/**` copied from `$STARTER/apps/storefront` (see removals), `apps/wholesale/package.json` (name `@dtc/wholesale`), `apps/wholesale/LICENSE` (the starter's MIT notice), `apps/wholesale/next.config.js`, `apps/wholesale/src/i18n/{request.ts,locales.ts}`, `apps/wholesale/src/i18n/__tests__/locales.test.ts`, `apps/wholesale/messages/{en-US,en-CA,fr-CA}.json`, `apps/wholesale/src/types/next-intl.d.ts`, `apps/wholesale/src/lib/{config.ts,features.ts}`, `apps/wholesale/src/lib/__tests__/features.test.ts`, `apps/wholesale/src/lib/util/{locale-header.ts,get-locale-header.ts}`, `apps/wholesale/src/lib/data/locale-actions.ts` (the last three ported from `apps/storefront`), `apps/wholesale/src/lib/util/__tests__/locale-header.test.ts`
- Modify: root `package.json` (script `"wholesale:dev": "turbo dev --filter=@dtc/wholesale"`), `.github/workflows/ci.yml` (job `validate`: build and test the wholesale app), `apps/backend/medusa-config.ts` (default CORS lists gain `http://localhost:8001`)
- Remove from the copy: `src/app/{buy,ucp,llms.txt}`, `src/lib/ucp`, product markdown routes and rewrites, the search UI (`src/lib/{search-client.ts,hooks/use-search-settled.tsx}`, `src/modules/{search,layout/components/search,store/components/search}`, `src/app/[countryCode]/(main)/search`), Adyen and PayPal files (`lib/data/adyen.ts`, `payment-button/adyen-payment-button.tsx`, `@adyen/*`, `@paypal/*` packages), `@vercel/analytics` and its `track` calls, the starter's demo pages (`terms`, `privacy`, `returns`, `shipping`, `contact`) and demo copy, `typescript.ignoreBuildErrors`, `agentRules`, the `Link: </.well-known/ucp>` header.
- Modify: `package.json` dependencies accordingly (remove `instantsearch.js`, `react-instantsearch`, `@medusajs/instantsearch-adapter`, `geist` and anything else no longer imported; add `next-intl@4.16.2`, `@fontsource-variable/inter`, `@fontsource-variable/oswald`, `@fontsource/ibm-plex-mono` at the versions in `apps/storefront/package.json`, `@medusajs/*` at `2.23.1`).

**Interfaces:**
- Produces:
  - `apps/wholesale` scripts: `dev` (`next dev -p 8001`), `build`, `start` (`next start -p 8001`), `lint` (`eslint .`), `typecheck` (`tsc --noEmit`), `test` (`node --test src/**/__tests__/*.test.ts` through a directory list, as in `apps/storefront`).
  - `locales = ["en-US", "en-CA", "fr-CA"] as const`, `type Locale`, `defaultLocaleFor(countryCode: string | null): Locale` (`ca` gives `en-CA`, otherwise `en-US`), `resolveLocale(cookieValue: string | null | undefined, countryCode: string | null): Locale` (unknown values fall back to `defaultLocaleFor`).
  - `withLocaleHeader(headers: Record<string, string> | undefined, locale: string | null): Record<string, string>`: adds `x-medusa-locale` only when `locale` is set and the caller did not pass one.
  - `features = { quotes: false, approvals: false, employeeInvites: false } as const`.
  - `src/lib/config.ts`: the retail wrapper around `sdk.client.fetch` that injects `x-medusa-locale`, plus the `MEDUSA_INTERNAL_BACKEND_URL` server-side override.

- [ ] **Step 1: Write the failing tests** (Node's built-in runner, relative `.ts` imports like `apps/storefront/src/lib/util/__tests__`):

```ts
// locales.test.ts
it("supports en-US, en-CA and fr-CA", () => assert.deepEqual(locales, ["en-US", "en-CA", "fr-CA"]))
it("defaults Canada to en-CA and everything else to en-US", ...)
it("falls back for an unknown or empty cookie value", () => assert.equal(resolveLocale("de-DE", "us"), "en-US"))
it("honours a supported cookie value", () => assert.equal(resolveLocale("fr-CA", "ca"), "fr-CA"))
// locale-header.test.ts
it("adds x-medusa-locale when a locale is set", ...)
it("does not override a caller-supplied header", ...)
it("adds nothing when the locale is null", ...)
// features.test.ts
it("hides quotes, approvals and employee invites at launch", () => assert.deepEqual(features, { quotes: false, approvals: false, employeeInvites: false }))
```

Run: `cd apps/wholesale && pnpm run test`
Expected: FAIL (the app does not exist yet). If `$STARTER` is unset, repeat Task 1 Step 1.

- [ ] **Step 2: Copy and prune.**
  - `cp -R "$STARTER/apps/storefront/." apps/wholesale/` then apply the removals above. Rename the package to `@dtc/wholesale`, set `private: true`, `engines.node` to `>=22.22.0`, keep `packageManager` consistent with the repo.
  - Switch dev and start ports to 8001. Add `output: "standalone"`, `poweredByHeader: false` and the Content-Security-Policy `headers()` block from `apps/storefront/next.config.js` (Stripe hosts kept, Klaviyo hosts dropped, `connect-src` from the backend origin). Keep `images.remotePatterns` for the S3 and media hosts the backend uses (`media.guiruimatcha.com` and `localhost`).
  - Copy `check-env-variables.js` and add `NEXT_PUBLIC_MEDUSA_BACKEND_URL` as required.
  - `pnpm install` from the repo root (this updates `pnpm-lock.yaml`; do not hand-edit it).

- [ ] **Step 3: Wire i18n.**
  - `next.config.js` wraps the config with `createNextIntlPlugin("./src/i18n/request.ts")`.
  - `src/i18n/request.ts` uses `getRequestConfig` to read the `_medusa_locale` cookie and the country code from the `[countryCode]` segment's header, calls `resolveLocale`, and loads `messages/en-US.json` merged under the chosen locale's messages (so `en-CA` and `fr-CA` can start as `{}`).
  - Root layout: `<html lang={locale}>`, wrapped in `NextIntlClientProvider`.
  - `src/types/next-intl.d.ts` declares `AppConfig.Messages` as `typeof import("../../messages/en-US.json")` so a missing key fails `tsc`.
  - Port `locale-actions.ts` (cookie get and set) and the `config.ts` wrapper from `apps/storefront`.
  - Route every remaining string in layout, nav and footer through `useTranslations` / `getTranslations`; later tasks do the same for their pages.

- [ ] **Step 4: Make the build honest.** The starter shipped with `ignoreBuildErrors: true`, so type errors exist. Run `cd apps/wholesale && pnpm run typecheck`, fix every error in place (no `@ts-ignore`, no casting away), and re-run until clean. If the root pnpm override `@types/react: 19.0.5` causes errors that a newer `@types/react` fixes, raise the root override for `@types/react` and `@types/react-dom` to `19.3.0` (the backend admin already runs React 19.3.1 after 1a), then re-run `pnpm --filter @dtc/storefront typecheck` and `pnpm --filter @dtc/storefront build` to prove the retail storefront is unaffected.

- [ ] **Step 5: Hide the features behind flags.** Wrap the quote prompt, quotes account pages and nav link, approvals pages and banners, spending-limit UI and the employee invite and employees cards in `features.*` checks (rendering nothing when false). Remove their nav links.

- [ ] **Step 6: Add CI.** In job `validate`, after "Build Storefront", add:

```yaml
      - name: Wholesale unit tests
        run: pnpm --filter @dtc/wholesale test

      - name: Build Wholesale
        env:
          NODE_ENV: production
        run: pnpm --filter @dtc/wholesale build
```

(`pnpm lint` and `pnpm typecheck` already run through Turbo for every app that defines the scripts.)

- [ ] **Step 7: Verify.**

Run:
```bash
cd apps/wholesale && pnpm run test && pnpm run lint && pnpm run typecheck && NODE_ENV=production pnpm run build
```
Expected: tests PASS, lint and typecheck clean, build succeeds with no `ignoreBuildErrors`.

- [ ] **Step 8: Commit.**

```bash
git add apps/wholesale pnpm-lock.yaml package.json .github/workflows/ci.yml apps/backend/medusa-config.ts
git commit -m "feat(wholesale): scaffold the wholesale app from the B2B starter with i18n plumbing" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Rebrand, application form, pending state, price display and cache fix

**Files:**
- Create: `apps/wholesale/src/app/[countryCode]/(main)/apply/page.tsx`, `src/modules/apply/components/application-form/index.tsx`, `src/lib/data/wholesale.ts` (server action `submitApplication`), `src/lib/util/{application-input,price-visibility,company-status}.ts`, `src/lib/data/fetch-options.ts`, `src/modules/products/components/wholesale-price/index.tsx`, `src/modules/account/components/application-status/index.tsx`, `src/lib/data/password-reset.ts` and the reset pages (ported from `apps/storefront`), tests under `src/lib/util/__tests__/` and `src/lib/data/__tests__/`, `messages/en-US.json` keys for all of the above
- Modify: `tailwind.config.js` (retail colour tokens, fonts, radii, spacing from `apps/storefront/tailwind.config.js`), `src/styles/globals.css`, `src/app/layout.tsx` (font imports as in retail), nav and footer templates (retail wordmark, retail footer structure with wholesale links and the retail policy pages), `src/lib/data/{products,variants,categories,collections,cart,customer}.ts`, `src/lib/data/cookies.ts`, home page and store page copy

**Interfaces:**
- Consumes: Task 4's `POST /store/wholesale/applications` and Task 9's i18n.
- Produces:
  - `type ApplicationInput` and `validateApplication(raw: Record<string, FormDataEntryValue | null>): { ok: true; value: ApplicationInput } | { ok: false; errors: Record<string, string> }`. Rules: `country` is `us` or `ca`; `business_type` is `cafe`, `shop` or `other`; `website_or_social`, `expected_monthly_volume`, business name, address fields, contact name, email and phone are required; `us_ein` matches `^\d{2}-?\d{7}$` when given; `ca_gst_hst_number` matches `^\d{9}\s?RT\s?\d{4}$` when given. The resale certificate field is shown only when `country` is `us` and `business_type` is `shop`, and it is optional (a shop may choose not to claim exemption); when a file is chosen it must be PDF, PNG or JPEG up to 4 MB.
  - `type CompanyAccess = "anonymous" | "no_company" | "pending" | "approved" | "rejected" | "suspended"`; `companyAccess(customer: { employee?: { company?: { status?: string } | null } | null } | null): CompanyAccess`.
  - `type PriceView = { kind: "msrp_only"; msrp: number; cta: "sign_in" } | { kind: "under_review" } | { kind: "inactive" } | { kind: "wholesale"; price: number; msrp: number }` and `priceView(access: CompanyAccess, variant: { calculated_price?: { calculated_amount?: number | null; original_amount?: number | null } | null }): PriceView`.
  - `pricedFetchOptions = { cache: "no-store" } as const` in `lib/data/fetch-options.ts`.
  - Flow: new applicant: `sdk.auth.register("customer", "emailpass", ...)` then `POST /store/wholesale/applications` with that registration token, then `sdk.auth.login`, set the auth cookie, redirect to `/account`. An existing retail customer signs in first, and `/apply` posts with the session token. A signed-in customer with no company is redirected to `/apply` from the account and cart pages.

- [ ] **Step 1: Write the failing tests** (`node --test`):

```ts
// price-visibility.test.ts
it("shows MSRP and a sign-in prompt to anonymous visitors", () => {
  assert.deepEqual(priceView("anonymous", variant(100, 100)), { kind: "msrp_only", msrp: 100, cta: "sign_in" })
})
it("says the application is under review while pending", () => assert.deepEqual(priceView("pending", variant(100, 100)), { kind: "under_review" }))
it("marks rejected and suspended accounts inactive and shows no price", ...)
it("shows the wholesale price next to MSRP for an approved account", () => {
  assert.deepEqual(priceView("approved", variant(73.17, 100)), { kind: "wholesale", price: 73.17, msrp: 100 })
})
it("falls back to MSRP only when an approved account has no wholesale price yet", ...) // calculated equals original
it("treats an unknown status as pending, so it never shows a wholesale price", () => {
  assert.equal(companyAccess(customerWith("weird")), "pending")
  assert.deepEqual(priceView(companyAccess(customerWith("weird")), variant(73.17, 100)), { kind: "under_review" })
})
// application-input.test.ts: rejects ca + 9-digit GST without RT; accepts "12-3456789" EIN; rejects country "fr";
//   requires website_or_social and expected_monthly_volume; accepts a 4 MB PDF and rejects a 4 MB + 1 one; rejects image/gif
// price-caching.test.ts
it("serves price-bearing data uncached", () => assert.deepEqual(pricedFetchOptions, { cache: "no-store" }))
it("no price-bearing data module uses the cache tags", () => {
  for (const file of ["products.ts", "variants.ts", "cart.ts", "categories.ts", "collections.ts"]) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8")
    assert.doesNotMatch(source, /getCacheOptions|next:\s*{/, file)
  }
})
```

Run: `cd apps/wholesale && pnpm run test`
Expected: FAIL (modules missing).

- [ ] **Step 2: Implement the pure helpers** and run the unit tests to PASS.

- [ ] **Step 3: Fix the cache.** The wholesale app must never serve cached prices across a login change. In `lib/data/{products,variants,categories,collections,cart}.ts`, drop `getCacheOptions` and `next: { tags }` from every request that can return prices, and spread `pricedFetchOptions` instead (tens of SKUs, so no cost worth caching). Keep `revalidateTag` calls on login and logout only for customer and cart state, and add a comment in `cookies.ts` that price data must not use `getCacheOptions`. The source-scan test above guards this.

- [ ] **Step 4: Rebrand.**
  - Port the retail tokens (`paper`, `ink`, `mist`, `matcha`, `ember`, radii, `rule` border width, `label` letter spacing, `display`, `mono` and `sans` font families), the three `@fontsource` imports and the shared utility classes (`btn-ink`, `btn-outline`) from `apps/storefront`.
  - Use the `GUIRUI` wordmark and the retail footer structure; footer links to policy pages point at the retail site (`NEXT_PUBLIC_RETAIL_URL` env, default `https://guiruimatcha.com`, paths from `apps/storefront/src/lib/policies.ts`).
  - Remove every trace of the starter's banner and demo copy.
  - A staging banner "Staging · test payments only" when `NEXT_PUBLIC_DEPLOY_ENV=staging`, with `robots` set to `noindex` in that case, as in retail.
  - Copy the retail password-reset request and reset pages and `lib/data/password-reset.ts`, passing `country_code` in metadata.

- [ ] **Step 5: Build the application page and states.**
  - `/apply` renders the form (all field labels, errors and help text from `messages/en-US.json`), posts through `submitApplication`, then shows a confirmation ("Application received" with the review timeline). A signed-in customer with a company is redirected to `/account`.
  - Account overview shows the company status through `application-status`: pending ("Application under review"), approved, rejected (polite message and the Faire link), suspended (contact message).
  - Product and cart price components render `priceView` results: MSRP labelled "Suggested retail", the wholesale price labelled "Your price" with MSRP struck through, and the pending, inactive and anonymous messages.
  - The store page shows "Catalog coming soon" when `/store/products` returns nothing.

- [ ] **Step 6: Verify.**

Run: `cd apps/wholesale && pnpm run test && pnpm run lint && pnpm run typecheck && grep -rniE "b2b starter|medusa b2b|acme|medusajs\.com|geist" src public next.config.js || echo "no demo copy"`
Expected: tests PASS, lint and typecheck clean, last line prints `no demo copy`.

Then start the backend and `pnpm --filter @dtc/wholesale dev` (port 8001) with the wholesale publishable key from the Task 3 script, and check with the browser MCP at desktop and 375 px widths: home, store (empty state), `/us/apply` (submit a valid application end to end; confirm the company appears pending in the admin), sign-in, account (pending banner), and a product page seen anonymous, pending and, after approving in the admin, approved (wholesale price next to MSRP; sign out and confirm the wholesale price is gone without a hard refresh). Capture screenshots.

- [ ] **Step 7: Commit.**

```bash
git add apps/wholesale
git commit -m "feat(wholesale): rebrand, application flow, pending state and uncached price display" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Checkout with the Stripe Payment Element, and the Faire Direct link

**Files:**
- Create: `apps/wholesale/src/modules/common/components/faire-direct-link/index.tsx`, `src/lib/util/faire-direct.ts`, `src/lib/util/__tests__/{faire-direct,payment-methods}.test.ts`, `src/app/api/payment-return/route.ts` (ported from `apps/storefront`, minus subscriptions)
- Modify: `src/modules/checkout/components/payment/index.tsx` (one Stripe provider), `payment-wrapper/{index,stripe-wrapper}.tsx` and `payment-container/index.tsx` and `payment-button/index.tsx` (replace the starter's `CardElement` and `confirmCardPayment` code with the retail `PaymentElement` and `confirmPayment({ redirect: "if_required" })` code), `src/lib/constants.tsx` (Stripe only), the cart, checkout summary and account overview templates (render the Faire link)

**Interfaces:**
- Produces:
  - `faireDirectUrl(value: string | undefined): string | null`: returns the value only when it parses as an `https:` URL, otherwise `null` (so `javascript:` and relative values are never rendered).
  - `<FaireDirectLink />` renders "Need net 60 terms? Order through our Faire shop" linking to `faireDirectUrl(process.env.NEXT_PUBLIC_FAIRE_DIRECT_URL)`, `rel="noopener noreferrer"`, and renders nothing when the URL is `null`.
  - `paymentInfoMap` (in `lib/constants.tsx`) lists only the Stripe provider id used by the backend (`pp_stripe_stripe`); `isStripeLike` stays.

- [ ] **Step 1: Write the failing tests.**

```ts
// faire-direct.test.ts
it("returns an https url as-is", () => assert.equal(faireDirectUrl("https://faire.com/direct/guirui"), "https://faire.com/direct/guirui"))
it("rejects non-https and malformed values", () => {
  for (const bad of [undefined, "", "javascript:alert(1)", "http://faire.com", "/direct/guirui", "not a url"]) assert.equal(faireDirectUrl(bad), null)
})
// payment-methods.test.ts
it("offers only the Stripe provider", () => assert.deepEqual(Object.keys(paymentInfoMap), ["pp_stripe_stripe"]))
it("leaves no references to the removed providers in the app source", () => {
  assert.doesNotMatch(allSource(), /adyen|paypal|ideal|bancontact|CardElement|confirmCardPayment|pp_system_default/i)
})
```

Run: `cd apps/wholesale && pnpm run test`
Expected: FAIL.

- [ ] **Step 2: Implement** the two helpers and the component; port the retail Payment Element files:
  - `stripe-wrapper.tsx` keeps the retail appearance variables, the remount-on-new-secret `key`, and throws clear errors for a missing key, promise or client secret.
  - `StripePaymentContainer` with `PaymentElement` options `{ layout: "accordion" }`, `onChange` setting the complete flag and `onLoadError` surfacing the message in the checkout error slot.
  - `payment-button` calls `stripe.confirmPayment({ elements, confirmParams: { return_url: `${origin}/api/payment-return?cart_id=...&country_code=...` }, redirect: "if_required" })` then `placeOrder()`.
  - Port `app/api/payment-return/route.ts` without the subscription branch.
  - Document in the component that card is the only method in 1b because the Stripe Dashboard has ACH and PAD disabled; do not filter methods in code.

- [ ] **Step 3: Run the tests, lint, typecheck and build.**

Run: `cd apps/wholesale && pnpm run test && pnpm run lint && pnpm run typecheck && NODE_ENV=production pnpm run build`
Expected: PASS.

- [ ] **Step 4: Check checkout against Stripe test mode.** With `STRIPE_API_KEY` (test) in the backend, `NEXT_PUBLIC_STRIPE_KEY` (test) in the wholesale app and `NEXT_PUBLIC_FAIRE_DIRECT_URL=https://example.com/faire`, a locally approved buyer and one hand-made wholesale product:
  - Pay with `4242 4242 4242 4242`: the order appears in the admin with the payment captured, the confirmation page renders, and the backend log (with `KLAVIYO_API_KEY` unset) shows a "would send Wholesale Order Placed" debug line and no retail event or Flight code.
  - Pay with `4000 0027 6000 3184` (3-D Secure): the `payment-return` route completes the order.
  - Pay with `4000 0000 0000 9995` (declined): the error shows in the checkout and the cart remains.
  - The Faire link shows on the cart, checkout and account pages, and disappears when the variable is unset.

- [ ] **Step 5: Commit.**

```bash
git add apps/wholesale
git commit -m "feat(wholesale): take card payments with the Stripe Payment Element and link to Faire Direct" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Retail site touchpoints

**Files:**
- Create: `apps/storefront/src/lib/wholesale-url.ts`, `apps/storefront/src/lib/util/__tests__/wholesale-url.test.ts`
- Modify: `apps/storefront/src/app/[countryCode]/(main)/cafes/page.tsx`, `apps/storefront/src/lib/mega-menu-data.ts`, `apps/storefront/src/modules/layout/components/mega-menu/index.tsx` (render an absolute `href` as a plain `<a>`), `apps/storefront/Dockerfile` (`ARG` and `ENV` `NEXT_PUBLIC_WHOLESALE_URL`)

**Interfaces:**
- Produces:
  - `wholesaleUrl(path: string, countryCode?: string): string`: `${NEXT_PUBLIC_WHOLESALE_URL ?? "https://wholesale.guiruimatcha.com"}${countryCode ? "/" + countryCode : ""}${path}`, with no double slash.
  - `isExternalHref(href: string): boolean` (`^https?://`).
  - Mega-menu changes: "Bulk Barista Bags (1kg)" links to `wholesaleUrl("/store")`, "Volume Pricing Tiers" to `wholesaleUrl("/")`, "Open Wholesale Account" to `wholesaleUrl("/apply")`. "Wholesale Sample Flight" and the other links stay on the retail `/cafes` page.
  - `/cafes`: the header gets an "Apply for a wholesale account" button to `wholesaleUrl("/apply")`; the inquiry section heading becomes "Talk to us first", the form unchanged.

- [ ] **Step 1: Write the failing test** `wholesale-url.test.ts` (`node --test`, picked up by the existing `test` script in `apps/storefront`):

```ts
it("builds an absolute url on the production wholesale host by default", () => assert.equal(wholesaleUrl("/apply"), "https://wholesale.guiruimatcha.com/apply"))
it("uses NEXT_PUBLIC_WHOLESALE_URL and avoids double slashes", () => {
  process.env.NEXT_PUBLIC_WHOLESALE_URL = "https://staging-wholesale.guiruimatcha.com/"
  assert.equal(wholesaleUrl("/apply", "us"), "https://staging-wholesale.guiruimatcha.com/us/apply")
})
it("flags only absolute urls as external", () => { assert.equal(isExternalHref("https://x.co"), true); assert.equal(isExternalHref("/cafes"), false) })
it("points the three wholesale mega-menu links at the wholesale site", () => {
  const links = megaMenuItems.find((i) => i.id === "cafes")!.sections.flatMap((s) => s.subColumns.flat())
  for (const label of ["Bulk Barista Bags (1kg)", "Volume Pricing Tiers", "Open Wholesale Account"]) {
    assert.match(links.find((l) => l.label === label)!.href, /^https:\/\/.*wholesale/)
  }
  assert.equal(links.find((l) => l.label === "Wholesale Sample Flight")!.href, "/cafes")
})
```

Run: `cd apps/storefront && pnpm run test`
Expected: FAIL (module missing).

- [ ] **Step 2: Implement.** `mega-menu-data.ts` builds the three hrefs with `wholesaleUrl` (build-time env). Retail pages must keep working with the variable unset (production default). Use `<a href>` for external links; keep `LocalizedClientLink` for the rest.

- [ ] **Step 3: Verify retail is unchanged otherwise.**

Run: `cd apps/storefront && pnpm run test && pnpm run lint && pnpm run typecheck && NODE_ENV=production pnpm run build`
Expected: PASS. Then with the dev server, check `/us/cafes` and the mega menu on desktop and mobile widths (browser MCP): the Apply button and the three menu links open the wholesale host, the inquiry form still submits, and nothing else on the page changed.

- [ ] **Step 4: Commit.**

```bash
git add apps/storefront
git commit -m "feat(storefront): link the cafes page and mega menu to the wholesale site" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Infrastructure: Dockerfile, compose, Traefik, CORS, verification, smoke test

**Files:**
- Create: `apps/wholesale/Dockerfile`
- Modify: `apps/backend/Dockerfile` and `apps/storefront/Dockerfile` (the `dependencies` stage also copies `apps/wholesale/package.json`, so `pnpm install --frozen-lockfile` still resolves the lockfile with the new workspace), `infra/docker-compose.prod.yml`, `infra/docker-compose.staging.yml`, `infra/traefik/guirui-security.yaml`, `infra/traefik/README.md`, `infra/verify-security.sh`, `infra/.env.production.example`, `infra/.env.staging.example`, `apps/backend/.env.template`, `scripts/smoke-test.mjs`, `scripts/tests/smoke-test.test.mjs`, `.github/workflows/ci.yml`, `docs/staging.md`

**Interfaces:**
- Produces:
  - Compose services `wholesale` (production) and `staging-wholesale` (staging): build `apps/wholesale/Dockerfile`; container names `dtc-prod-wholesale` and `dtc-staging-wholesale`; container port 8001; healthcheck `curl -fL http://localhost:8001/`; networks as the storefront services; `MEDUSA_INTERNAL_BACKEND_URL` set to the internal backend service.
  - Build args and env: `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `NEXT_PUBLIC_BASE_URL` (`https://wholesale.guiruimatcha.com` or `https://staging-wholesale.guiruimatcha.com`), `NEXT_PUBLIC_DEFAULT_REGION`, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY: ${WHOLESALE_PUBLISHABLE_KEY:?WHOLESALE_PUBLISHABLE_KEY must be set (any new pk_ value)}`, `NEXT_PUBLIC_STRIPE_KEY`, `NEXT_PUBLIC_FAIRE_DIRECT_URL`, `NEXT_PUBLIC_RETAIL_URL`, `NEXT_PUBLIC_DEPLOY_ENV`. The Coolify variable is named `WHOLESALE_PUBLISHABLE_KEY` because the retail storefront in the same resource already uses `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`.
  - Traefik labels: router `dtc-wholesale` rule ``Host(`wholesale.guiruimatcha.com`)`` and `dtc-staging-wholesale` rule ``Host(`staging-wholesale.guiruimatcha.com`)``, entrypoint `https`, `tls.certresolver=letsencrypt`, service port 8001.
  - `guirui-security.yaml`: routers `guirui-wholesale-https` (service `dtc-wholesale@docker`, middlewares `guirui-cloudflare-ipallow`, `guirui-common-headers`, priority 1000) and `guirui-staging-wholesale` (service `dtc-staging-wholesale@docker`, the same plus `guirui-admin-auth`, priority 1000); the `guirui-http-redirect` rule gains both hosts.
  - Backend, worker and migrator env: `STORE_CORS` and `AUTH_CORS` defaults gain the matching wholesale host; backend and worker gain `WHOLESALE_URL`, `WHOLESALE_NOTIFY_EMAIL`, `FAIRE_DIRECT_URL`; the migrator gains `WHOLESALE_PUBLISHABLE_KEY`. Staging keeps Klaviyo off (`KLAVIYO_API_KEY: ""`).
  - `verify-security.sh`: new `WHOLESALE_BASE` and `STAGING_WHOLESALE_BASE` variables and checks `check_wholesale` (GET `/us` returns 200 with the security headers and a Content-Security-Policy containing `default-src`) and `check_staging_wholesale` (returns 401 with `WWW-Authenticate: Basic`), and `check_http_redirect` covers both hosts.
  - `smoke-test.mjs`: env `WHOLESALE_URL` and `WHOLESALE_PUBLISHABLE_KEY`; when both are set, a `wholesaleChecks()` section requests `/store/products?limit=100&fields=*variants.calculated_price` with the wholesale key and no auth and fails if any variant's `calculated_price.price_list_id` is set (an anonymous caller must never see a price-list price), then checks that `${WHOLESALE_URL}/us` renders text `Wholesale` and `${WHOLESALE_URL}/us/apply` renders `Apply`, reusing `waitForPage` and the basic auth header.

- [ ] **Step 1: Write the failing smoke-test cases** in `scripts/tests/smoke-test.test.mjs`:

```js
test("passes the wholesale checks when no anonymous variant carries a price list price", ...)   // stub backend returns variants without price_list_id; wholesale stub answers 200 with "Wholesale" and "Apply"
test("fails when an anonymous wholesale product read exposes a price list price", async () => {
  // stub returns calculated_price: { price_list_id: "plist_1", calculated_amount: 73 }
  assert.equal(code, 1); assert.match(output, /FAIL .*price list/)
})
test("skips the wholesale section when WHOLESALE_URL is unset", ...)
```

Run: `node --test scripts/tests/smoke-test.test.mjs`
Expected: the two new wholesale cases FAIL.

- [ ] **Step 2: Implement `wholesaleChecks()`** in `scripts/smoke-test.mjs` (called after `storefrontChecks`), and update the header comment with the new env vars. Run the same command; Expected: all cases PASS.

- [ ] **Step 3: Create `apps/wholesale/Dockerfile`** by copying `apps/storefront/Dockerfile` and changing: `COPY apps/wholesale ...` and every `apps/storefront` path, `PORT=8001`, `EXPOSE 8001`, the healthcheck and `CMD ["node", "apps/wholesale/server.js"]`, and the `ARG`/`ENV` list to the wholesale build args above. Add `COPY apps/wholesale/package.json ./apps/wholesale/package.json` to the `dependencies` stage of all three Dockerfiles.

- [ ] **Step 4: Edit compose, Traefik, verify script, env examples and docs** as listed in Interfaces. In `docs/staging.md` add the two DNS rows (A records `wholesale` and `staging-wholesale` to `51.81.203.43`, proxied, single-level names) and the new Coolify variables. In `infra/traefik/README.md` add the two hosts and routers to the tables and change "six hostnames" to "eight".

- [ ] **Step 5: Extend CI.** In job `validate`, add the wholesale build env vars (`NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` is already set) and, in "Validate Docker Compose Configuration", add `WHOLESALE_PUBLISHABLE_KEY: pk_test_key`. In job `e2e`, add after "Build and start storefront":

```yaml
      - name: Build and start wholesale
        working-directory: apps/wholesale
        env:
          NODE_ENV: production
          NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY: pk_ci_0000000000000000000000000000000000000000000000000000000000000002
        run: |
          pnpm build
          nohup pnpm exec next start -p 8001 > "$RUNNER_TEMP/wholesale.log" 2>&1 &
          for i in $(seq 1 30); do
            curl -s -o /dev/null http://localhost:8001 && exit 0
            sleep 2
          done
          tail -n 200 "$RUNNER_TEMP/wholesale.log"
          exit 1
```

and give the smoke test step `WHOLESALE_URL: http://localhost:8001` and `WHOLESALE_PUBLISHABLE_KEY: pk_ci_...0002`. Add `http://localhost:8001` to the job's `STORE_CORS` and `AUTH_CORS`. Add `tail -n 200 "$RUNNER_TEMP/wholesale.log" || true` to the failure log step. Also update the staging and production deploy jobs: smoke test steps get `WHOLESALE_URL` (`vars.STAGING_WHOLESALE_URL` defaulting to `https://staging-wholesale.guiruimatcha.com`, and `https://wholesale.guiruimatcha.com`) and `WHOLESALE_PUBLISHABLE_KEY` (`vars.STAGING_WHOLESALE_PUBLISHABLE_KEY`, and `secrets.WHOLESALE_PUBLISHABLE_KEY`).

- [ ] **Step 6: Verify.**

Run:
```bash
node --test scripts/tests/smoke-test.test.mjs
bash scripts/tests/coolify-deploy.test.sh
WHOLESALE_PUBLISHABLE_KEY=pk_test POSTGRES_PASSWORD=x JWT_SECRET=x COOKIE_SECRET=x NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_test docker compose -f infra/docker-compose.prod.yml config --quiet
WHOLESALE_PUBLISHABLE_KEY=pk_test POSTGRES_PASSWORD=x JWT_SECRET=x COOKIE_SECRET=x NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_test docker compose -f infra/docker-compose.staging.yml config --quiet
ruby -ryaml -e 'YAML.load_file("infra/traefik/guirui-security.yaml"); YAML.load_file(".github/workflows/ci.yml"); puts "yaml ok"'
bash -n infra/verify-security.sh && echo "verify script parses"
docker build -f apps/wholesale/Dockerfile -t dtc-wholesale-check .
docker build -f apps/backend/Dockerfile --target dependencies -t dtc-backend-deps-check .
```
Expected: tests pass; both compose files render with no output; `yaml ok`; `verify script parses`; both images build (the second proves `pnpm install --frozen-lockfile` resolves with the new workspace).

- [ ] **Step 7: Commit.**

```bash
git add apps infra scripts .github docs/staging.md
git commit -m "chore(infra): deploy the wholesale app behind Traefik with CORS, verification and smoke checks" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: Rollout checklist (staging, then production)

**Files:**
- Modify: `docs/staging.md` (the checklist below, as a "Wholesale portal rollout" section)

This task is a manual checklist. Nothing is pushed or deployed without the owner's go-ahead. Phase 1a must already be live in the target environment.

- [ ] **Step 1: Pre-flight (local).**
  - Run `pnpm lint && pnpm typecheck`, `cd apps/backend && pnpm run test:unit && pnpm run test:integration:http`, `pnpm --filter @dtc/wholesale test`, `pnpm --filter @dtc/storefront test`, `node --test scripts/tests/smoke-test.test.mjs`.
  - Expected: all green.
  - Open the PR to `main` and wait for CI (`validate` and `e2e`, including the "Migrate again (must be a no-op)" step).

- [ ] **Step 2: Owner prerequisites (manual, not automated).**
  - Cloudflare DNS, proxied, single-level names: A `staging-wholesale` and A `wholesale`, both to `51.81.203.43`.
  - Generate two new publishable key values (`echo "pk_$(openssl rand -hex 32)"`): one for staging, one for production.
  - Coolify, staging resource: set `WHOLESALE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_FAIRE_DIRECT_URL`, `WHOLESALE_NOTIFY_EMAIL` (leave unset to use `cafes@guiruimatcha.com`), and Stripe test keys (the existing `NEXT_PUBLIC_STRIPE_KEY`). If the resource sets `STORE_CORS` or `AUTH_CORS` explicitly, add the staging wholesale host there too.
  - Coolify, production resource: the same with the production key and live Stripe keys. Keep ACH and PAD disabled in the Stripe Dashboard (phase 2 enables them).
  - GitHub: variables `STAGING_WHOLESALE_PUBLISHABLE_KEY` and optionally `STAGING_WHOLESALE_URL`; secret `WHOLESALE_PUBLISHABLE_KEY`.
  - Traefik: re-run `infra/traefik/apply-guirui-security.sh` on the Coolify host so the new routers and redirect rule are installed.

- [ ] **Step 3: Staging deploy.** Cherry-pick the 1b commits onto `origin/staging` (no force-push; see `docs/staging.md`), push, and let **Deploy to Staging** run. Expected: the migrator logs `release-2026-12-01-wholesale-setup`; the smoke test passes including the wholesale section.

- [ ] **Step 4: Staging checks.**
  - `GUIRUI_ADMIN_USER=... GUIRUI_ADMIN_PASSWORD=... infra/verify-security.sh` (with the staging bases exported): all PASS for the wholesale hosts.
  - Create a hand-made test product in the Wholesale channel in the staging admin (MSRP 100, a price on the "Wholesale prices" list, shipping profile set), and make sure the wholesale region has a shipping option.
  - Apply on `https://staging-wholesale.guiruimatcha.com` as a new applicant; confirm "application received" and, with Klaviyo off on staging, check the backend log for the would-send events.
  - Confirm: pending account sees "Application under review" and cannot add to cart; approve in the staging admin; the buyer then sees the wholesale price beside MSRP and can check out with `4242 4242 4242 4242`; the order shows paid in the admin; fulfilling is allowed; sign out and back in and confirm no stale prices.
  - Apply with an existing retail account (same email as a retail customer): no second customer is created; the retail site still shows retail prices for that customer.
  - Suspend the company: prices revert to MSRP and the cart cannot be completed. Reinstate.
  - Retail regression: a card checkout on staging retail still works and sends its normal events; searching the retail site for the test wholesale product returns nothing.
  - `/cafes` Apply button and the three mega-menu links open `staging-wholesale` (staging builds set `NEXT_PUBLIC_WHOLESALE_URL`).
  - Rejected-company flow: reject a second application; the Faire link appears in the rejection event.

- [ ] **Step 5: Production deploy (owner's go-ahead).** Merge the PR to `main`. Expected: the production migrator runs the release script once (it creates the channel, key, group and price list; the key token equals `WHOLESALE_PUBLISHABLE_KEY`), then **Deploy to Production** and its read-only smoke test pass.

- [ ] **Step 6: Production checks.**
  - `infra/verify-security.sh` against production: all PASS.
  - Open `https://wholesale.guiruimatcha.com`: renders; `/us/apply` renders.
  - In the production admin: confirm the "Wholesale" channel, the "Wholesale – approved" group, an empty "Wholesale prices" list, and that the Companies page lists applications.
  - Submit one real application with the owner's own email, approve it, confirm the approved email event (when Klaviyo templates exist), then suspend and reinstate it, or delete it if it was a test.
  - Verify no product is orderable yet (catalog is phase 2) and the store page says "Catalog coming soon".

- [ ] **Step 7: Owner follow-ups (not blocking).** Build the Klaviyo flows for the five new metrics (Wholesale Application Received, Wholesale Application Internal Notice, Wholesale Application Approved, Wholesale Application Rejected, Wholesale Order Placed); supply wholesale prices, case sizes and the 1kg bag for the phase 2 seed; check Faire's pricing rules before publishing prices (spec section 9).

- [ ] **Step 8: Commit the checklist.**

```bash
git add docs/staging.md
git commit -m "docs: add the wholesale portal rollout checklist" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## API facts and where they come from

| Fact | Source | Status |
| --- | --- | --- |
| A hook accepts one handler; a second throws `Cannot define multiple hook handlers for the <name> hook`. | `@medusajs/workflows-sdk@2.21.2` `dist/utils/composer/create-hook.js` | Verified |
| `addToCartWorkflow`, `updateCartWorkflow` and `completeCartWorkflow` each have a `validate` hook; `createCartWorkflow.hooks.cartCreated` and `createOrderWorkflow.hooks.orderCreated` exist. | `medusajs/medusa` tag `v2.23.1`, `core-flows/src/cart/workflows/*.ts`, `order/workflows/create-order.ts`, plus the starter's usage at 2.23.0 | Verified |
| `createOrderFulfillmentWorkflow` has only the `fulfillmentCreated` hook (no `validate`), and its only API caller is `POST /admin/orders/:id/fulfillments`. | `core-flows/src/order/workflows/create-fulfillment.ts`, `packages/medusa/src/api/admin/orders/middlewares.ts` at `v2.23.1` | Verified |
| `createCustomerAccountWorkflow` takes `{ authIdentityId, customerData }` and has its own `validate` hook. Core-flows for customer groups, sales channels, API keys and price lists exist with the names used here (`linkCustomersToCustomerGroupWorkflow`, `createPriceListsWorkflow` with `price_lists_data`, `linkSalesChannelsToApiKeyWorkflow`, `createSalesChannelsWorkflow`). | `core-flows/src/{customer,customer-group,price-list,sales-channel,api-key}/workflows` at `v2.23.1` | Verified |
| `MedusaError.Types.NOT_ALLOWED` maps to HTTP 400, `FORBIDDEN` to 403, `CONFLICT` to 409. | `@medusajs/framework@2.21.2` `dist/http/middlewares/error-handler.js` | Verified |
| `medusaIntegrationTestRunner` reads `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_TEMP_NAME`. | `@medusajs/test-utils@2.21.2` dist | Verified |
| `db:generate` diffs against `.snapshot-<database name>.json` in the module's migrations folder. | Medusa behaviour, not read in source | Verify in Task 2 Step 4 |
| `GET /store/products` applies the signed-in customer's groups to price list rules. | Medusa docs, not read in source | Verify: Task 4's pricing test decides; stop and report if it fails |
| Price list rule attribute is `customer.groups.id`. | Medusa docs | Verify: Task 3's integration test |
| Query paths `cart.sales_channel.metadata`, `order.sales_channel.metadata`, `customer.employee.company.status`, `employees.customer.id`, and `payment_collections.status === "completed"` after capture. | Inferred from core-flows field lists and the starter | Verify: Tasks 4 and 5 integration tests |
| Custom middleware on `/admin/orders/:id/fulfillments` runs alongside the core route middleware, and `authenticate(..., { allowUnregistered: true })` accepts a registered identity with no customer. | Medusa middleware docs; `POST /store/customers` uses the same option | Verify: Task 4 and Task 5 integration tests |
| `pnpm install --frozen-lockfile` fails in a Docker stage that lacks a workspace package's `package.json` listed in the lockfile. | pnpm behaviour, not tested here | The `COPY` lines are harmless either way; Task 13 Step 6 builds the image |

## Spec requirements not placed in 1b

- **Paid quote acceptance** (6.6): phase 2. In 1b the accept route refuses (Task 6).
- **Bank-debit processing state, minimums, case-pack seed, tax-exempt provider, line sheet, one-click reorder, wholesale shipping options** (sections 6.4 seed, 6.5, 6.6 ACH and PAD, 6.7, 6.9): phase 2. Only the `tax_exempt` flag and certificate storage exist in 1b.
- **Standing orders and pausing them on suspend** (6.3 item 6, 6.8): phase 3.
- **Klaviyo events Wholesale Payment Processing and Failed, Standing Order events, Quote Sent** (6.10): phases 2 and 3.
- **`createOrderFulfillmentWorkflow` validate hook** (6.6): the hook does not exist in 2.23.1. Guard is a route middleware instead (Task 5). A fulfillment created by any future code path that calls the workflow directly is not covered; revisit when phase 2 adds such a path.
- **Employee and team routes**, `POST /store/companies` and company deletion by buyers: intentionally not ported (see decisions).
