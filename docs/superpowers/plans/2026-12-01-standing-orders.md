# Wholesale Standing Orders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An approved café can repeat an order on a schedule, and the server charges its saved card and places the order without ever charging twice.

**Architecture:** A custom `standingOrder` Medusa module holds orders, items and dated runs. Pure functions decide dates, prices and what a run does next; a thin runner performs one step at a time and stores its progress, so any crash resumes. Charging uses an unconfirmed PaymentIntent created through Medusa, then confirmed by a small Stripe client.

**Tech Stack:** Medusa 2.23.1, Next 16 (`apps/wholesale`), Stripe Payment Element, jest, node:test.

**Spec:** `docs/superpowers/specs/2026-12-01-standing-orders-design.md`

## Global Constraints

- `STANDING_ORDERS_ENABLED` is off unless exactly `"true"`. Off means no creation and no charging; existing orders stay readable and cancelable.
- `STANDING_ORDERS_PERCENT_OFF` is an integer 0–10, default 0; anything else counts as 0.
- Cadence is 2, 4, 6 or 8 weeks (default 4). Ship day is 1, 2 or 3 (Monday to Wednesday).
- Dates are `YYYY-MM-DD` strings; "today" is in `America/Los_Angeles`.
- `charge_on` = `ship_on` − 1 day. Reminder = `charge_on` − 3 days. Retry = 2 days after a decline, once. Late limit = 3 days. Resume needs at least 5 days before `ship_on`.
- Price per unit = min(ladder price at that quantity, list price less percent, held price while the hold lasts), in cents. Never above the ladder price.
- A run never charges more than the told amount, and never without a reminder.
- Only approved companies; only published Wholesale-channel variants; never the sample box (`kind: sample`).
- No new npm packages. No `console.log`. All buyer-facing text in `apps/wholesale/messages/en-US.json`.
- One handler per Medusa workflow hook (`hook-registry.unit.spec.ts`).
- Follow `AGENTS.md`. Run integration tests with `DB_HOST=localhost DB_PORT=5434`, `REDIS_URL` unset, Node 24.

## Review Focus

1. Worker stops between confirming the card and placing the order: the next job places the order and does not charge again (Task 5).
2. Stripe's webhook completes the cart first: the run adopts that order (Task 5).
3. Buyer raises a quantity after the reminder: the new total they saw becomes the told amount; a price rise they did not see holds the run (Tasks 4, 6).
4. Job down for a week: the run is held and the owner told, and the following date is still scheduled (Task 5).
5. Clock change in March or November: dates neither repeat nor skip (Task 1).

## File Structure

Backend (`apps/backend/src`):

| Path | Responsibility |
|---|---|
| `modules/standing-order/{index,service}.ts`, `models/*.ts`, `migrations/` | Storage only |
| `links/standing-order-{customer,company}.ts` | Links |
| `utils/standing-order/dates.ts` | Calendar arithmetic |
| `utils/standing-order/pricing.ts` | Unit price, totals, settings |
| `utils/standing-order/run-plan.ts` | What a run does next (pure) |
| `utils/standing-order/stripe-intents.ts` | Retrieve and confirm a PaymentIntent |
| `utils/standing-order/events.ts` | Klaviyo payloads |
| `workflows/standing-order/*.ts` | create-from-order, change, process-run |
| `subscribers/standing-order-*.ts` | order placed, company suspended, notices |
| `jobs/standing-orders.ts` | Reminders, then due runs |
| `api/store/standing-orders/**`, `api/admin/standing-orders/**` | Routes |
| `admin/routes/standing-orders/**` | Admin pages |

Wholesale (`apps/wholesale/src`): `lib/data/standing-orders.ts`, `lib/util/standing-order.ts`, `modules/standing-orders/**`, `app/[countryCode]/(main)/account/@dashboard/standing-orders/**`, plus edits to the cart summary and payment session start.

---

### Task 1: Dates

**Files:** Create `utils/standing-order/dates.ts`; Test `utils/standing-order/__tests__/dates.unit.spec.ts`

**Interfaces — Produces:**
```ts
export type ShipDay = 1 | 2 | 3
export type CadenceWeeks = 2 | 4 | 6 | 8
export const CADENCES: readonly CadenceWeeks[]
export const SHIP_DAYS: readonly ShipDay[]
export function addDays(date: string, days: number): string
export function daysBetween(from: string, to: string): number
export function todayIn(now: Date, timeZone?: string): string   // default America/Los_Angeles
export function firstShipOn(orderedOn: string, weeks: CadenceWeeks, day: ShipDay): string
export function nextShipOn(shipOn: string, weeks: CadenceWeeks): string
export function resumeShipOn(today: string, day: ShipDay): string
export function chargeOn(shipOn: string): string
export function remindOn(shipOn: string): string
```

- [ ] **Step 1: Failing tests**
```ts
expect(firstShipOn("2026-12-01", 4, 1)).toBe("2026-12-28") // +4 weeks is Tue 2026-12-29; its week's Monday
expect(nextShipOn("2026-12-28", 4)).toBe("2027-01-25")
expect(nextShipOn("2027-03-01", 2)).toBe("2027-03-15") // across the March clock change
expect(nextShipOn("2026-10-26", 2)).toBe("2026-11-09") // across the November clock change
expect(chargeOn("2027-01-25")).toBe("2027-01-24")
expect(remindOn("2027-01-25")).toBe("2027-01-21")
expect(resumeShipOn("2026-12-01", 1)).toBe("2026-12-07") // 6 days away
expect(resumeShipOn("2026-12-03", 1)).toBe("2026-12-14") // 4 days is too soon
expect(todayIn(new Date("2026-12-02T06:00:00Z"))).toBe("2026-12-01")
```
`firstShipOn` is the chosen weekday in the ISO week that contains `orderedOn` + weeks.
- [ ] **Step 2:** Run `TEST_TYPE=unit npx jest standing-order/__tests__/dates` → FAIL, module missing
- [ ] **Step 3:** Implement with UTC-midnight `Date` arithmetic and `Intl.DateTimeFormat("en-CA", { timeZone })`; no local-time getters
- [ ] **Step 4:** Run again → PASS
- [ ] **Step 5:** Commit `feat(backend): standing order dates`

### Task 2: Prices and settings

**Files:** Create `utils/standing-order/pricing.ts`; Test `__tests__/pricing.unit.spec.ts`

**Interfaces — Consumes:** `PriceBreak` from `utils/wholesale-price-breaks.ts`. **Produces:**
```ts
export function isEnabled(env: NodeJS.ProcessEnv): boolean
export function percentOff(env: NodeJS.ProcessEnv): number
export type HeldPrice = { amount: number; until: string }
export function unitPrice(input: { breaks: readonly PriceBreak[]; quantity: number; percentOff: number; held?: HeldPrice | null; on: string }): number | null
export function itemsTotal(lines: readonly { unit: number; quantity: number }[]): number
```

- [ ] **Step 1: Failing tests** with Mist breaks 115 / 109 from 5 / 104 from 10
```ts
expect(unitPrice({ breaks, quantity: 2, percentOff: 0, on })).toBe(115)
expect(unitPrice({ breaks, quantity: 2, percentOff: 5, on })).toBe(109.25)
expect(unitPrice({ breaks, quantity: 10, percentOff: 5, on })).toBe(104)   // best price wins, not stacked
expect(unitPrice({ breaks, quantity: 2, percentOff: 0, held: { amount: 110, until: on }, on })).toBe(110)
expect(unitPrice({ breaks, quantity: 2, percentOff: 0, held: { amount: 120, until: on }, on })).toBe(115)
expect(unitPrice({ breaks, quantity: 2, percentOff: 0, held: { amount: 110, until: "2026-01-01" }, on })).toBe(115)
expect(unitPrice({ breaks: [], quantity: 2, percentOff: 0, on })).toBeNull()
expect(percentOff({ STANDING_ORDERS_PERCENT_OFF: "11" })).toBe(0)
expect(isEnabled({ STANDING_ORDERS_ENABLED: "1" })).toBe(false)
```
- [ ] **Step 2–4:** Fail, implement in integer cents, pass
- [ ] **Step 5:** Commit `feat(backend): standing order prices`

### Task 3: Module, links and reserved metadata

**Files:** Create the module, models, links and generated migration; Modify `medusa-config.ts` (register), `utils/cart-metadata-guard.ts`; Test `integration-tests/http/standing-orders/module.spec.ts`, `cart-metadata-guard.unit.spec.ts`

**Interfaces — Produces** `STANDING_ORDER_MODULE = "standingOrder"` and:

| Model | Fields |
|---|---|
| `standing_order` | `id, customer_id, company_id, source_order_id unique, region_id, currency_code, status(active\|paused\|canceled), paused_reason?, cadence_weeks, ship_day, next_ship_on, shipping_address json, provider_id, payment_method_id, card_brand?, card_last4?, consent_version, consented_at, skip_next bool` |
| `standing_order_item` | `id, variant_id, quantity, held_amount?, held_until?` (belongs to order) |
| `standing_order_run` | `id, ship_on, status(scheduled\|reminded\|processing\|succeeded\|held\|failed\|skipped\|needs_attention), told_amount?, reminded_at?, attempt (default 1), confirmed_attempt (default 0), retry_on?, cart_id?, payment_session_id?, payment_intent_id?, completion_attempts (default 0), last_completion_at?, refunded_at?, order_id?, last_error?` (belongs to order) |

Also create `utils/standing-order/event-names.ts`:
```ts
export const StandingOrderEvents = {
  Started: "standing_order.started", Reminder: "standing_order.reminder",
  PaymentFailed: "standing_order.payment_failed", Held: "standing_order.held",
  Paused: "standing_order.paused", Canceled: "standing_order.canceled",
  NeedsAttention: "standing_order.needs_attention",
} as const
export type StandingOrderEventData = { id: string; run_id?: string; reason?: string }
```
Later tasks emit these through `Modules.EVENT_BUS` after their writes succeed.

Unique index on `(standing_order_id, ship_on)`. Cart metadata keys starting `standing_order_run` are reserved; `standing_order` (the buyer's choice) is not.

- [ ] **Step 1:** Failing tests: creating two runs with the same `ship_on` rejects; a second `standing_order` with the same `source_order_id` rejects; `withoutReservedMetadata` drops `standing_order_run_id` and keeps `standing_order`
- [ ] **Step 2:** Run → FAIL
- [ ] **Step 3:** Implement; `npx medusa db:generate standingOrder`
- [ ] **Step 4:** Run both specs, then `npx medusa db:migrate` twice (second is a no-op) → PASS
- [ ] **Step 5:** Commit `feat(backend): standing order module`

### Task 4: Create from an order

**Files:** Create `workflows/standing-order/create-from-order.ts`, `subscribers/standing-order-order-placed.ts`, `utils/standing-order/choice.ts`; Test `choice.unit.spec.ts`, `integration-tests/http/standing-orders/create.spec.ts`

**Interfaces — Consumes:** Tasks 1–3, `priceBreaksFor` (extract the per-variant pricing loop of `api/store/wholesale/price-breaks/route.ts` into `utils/wholesale-price-breaks-query.ts` as `priceBreaksFor(container, { customerId, regionId, currencyCode, variantIds }): Promise<Record<string, PriceBreak[]>>` and use it there too). **Produces:**
```ts
export type Choice = { weeks: CadenceWeeks; day: ShipDay; consent_version: string }
export const CONSENT_VERSION = "2026-12-01"
export function parseChoice(value: unknown): Choice | null
export async function createStandingOrderFromOrder(container, orderId: string): Promise<string | null>
```
Reads `cart.metadata.standing_order`; excludes samples; stores held prices for six months; stores the Stripe payment method id, brand and last four from the order's payment data (`payment_method` there may be an id or an expanded object); creates the first run as `scheduled`; emits `Started`.

Also create `utils/standing-order/estimate.ts`: `estimateRun(container, orderId, items?): Promise<{ lines: { variant_id: string; quantity: number; unit: number }[]; total: number; problem: string | null }>`. It prices items with `priceBreaksFor` and `unitPrice`, builds a Wholesale cart with those unit prices, the saved address and the cheapest shipping option, reads `cart.total` (tax included), and deletes the cart. A shipping price above 0, an unpublished, non-Wholesale or sample variant, or too little stock is the `problem`.

- [ ] **Step 1: Failing tests:** valid choice creates one order, two items, one run with the Task 1 date; replaying the event creates nothing more; a wrong `consent_version`, a pending company, an order with only a sample, the switch off, or a Stripe payment without a saved card create nothing; sample lines are left out; `estimateRun` equals the source cart's total for the same items and leaves no cart behind
- [ ] **Step 2–4:** Fail, implement, pass (manual provider `pp_system_default` accepted only when `NODE_ENV === "test"`)
- [ ] **Step 5:** Commit `feat(backend): start a standing order from an order`

### Task 5: Run processing

**Files:** Create `utils/standing-order/run-plan.ts`, `stripe-intents.ts`, `workflows/standing-order/process-run.ts`, `jobs/standing-orders.ts`; Test `run-plan.unit.spec.ts`, `stripe-intents.unit.spec.ts`, `integration-tests/http/standing-orders/run.spec.ts`

**Interfaces — Produces:**
```ts
export type RunFacts = {
  enabled: boolean; orderStatus: string; companyStatus: string | null; today: string; shipOn: string
  skipNext: boolean; remindedAt: string | null; toldAmount: number | null; total: number | null
  itemProblem: string | null; attempt: number; retryOn: string | null
  confirmedAttempt: number; completionAttempts: number; minutesSinceCompletion: number | null
  cartId: string | null; orderIdForCart: string | null
  intent: { id: string; status: string; refunded: boolean } | null
}
export type NextStep =
  | { do: "nothing" } | { do: "skip" } | { do: "hold"; reason: string } | { do: "pause"; reason: string }
  | { do: "create_cart" } | { do: "create_intent" } | { do: "confirm" } | { do: "complete" }
  | { do: "adopt_order"; orderId: string } | { do: "declined" } | { do: "refund" }
  | { do: "needs_attention"; reason: string }
export function nextStep(facts: RunFacts): NextStep
export async function retrieveIntent(id: string, deps: StripeDeps): Promise<Intent>
export async function confirmIntent(id: string, input: { paymentMethod: string; idempotencyKey: string }, deps: StripeDeps): Promise<Intent>
export async function refundIntent(id: string, input: { idempotencyKey: string }, deps: StripeDeps): Promise<void>
export async function processRun(container, runId: string, now: Date): Promise<NextStep["do"]>
```
`processRun` holds `container.resolve(Modules.LOCKING)` on `standing-order-run-<id>`, and loops `nextStep` until it returns `nothing`, `skip`, `hold`, `pause`, `declined` or the run has an order. An existing order for the cart wins over every other fact. Once an intent exists, only the switch, the intent and the order decide; the pre-charge checks (company, reminder, total, items, lateness) apply until then, and again before a retry confirms.

Charge states, for an intent that is not refunded:
- `requires_confirmation` or `requires_payment_method` with `confirmedAttempt < attempt` and `retryOn` empty or due: `confirm`. Write `confirmed_attempt` after Stripe answers; a repeat reuses the same key, so Stripe repeats its answer.
- `requires_payment_method` or `requires_action` with `confirmedAttempt === attempt`: first attempt is `declined` (set `attempt` 2 and `retry_on` today + 2, emit `PaymentFailed`), second is `pause`.
- `retryOn` in the future, or `processing`: `nothing`. `canceled`: `hold`.
- `succeeded`: `complete` when `completionAttempts` is 0, or 1 and at least 10 minutes have passed; `refund` at 2 after another 10 minutes; otherwise `nothing`. The wait lets Stripe's webhook finish.
- Any refunded intent with no order: `needs_attention`. Never complete a refunded payment.

`refund` uses key `standing-order-refund-<run id>`, treats `charge_already_refunded` as done, re-checks for an order immediately before calling, sets `refunded_at`, then the run is `needs_attention`. The shipping method is the cheapest option and must cost 0, else `hold`. The cart's total must be at most `told_amount` before an intent is created. `pp_system_default` is accepted only when `NODE_ENV === "test"`, where creating its session stands for a succeeded intent. The PaymentIntent is created with `createPaymentSessionsWorkflow` and data `{ payment_method_types: ["card"], payment_method, metadata: { standing_order_run_id } }`, no `confirm`. Every finish creates the run for `nextShipOn` (ignoring a unique conflict).

- [ ] **Step 1: Failing `nextStep` tests** (one fact changed from a ready run each): switch off → nothing; paused or canceled → nothing; company suspended → pause; `skipNext` → skip; not yet `charge_on` → nothing; 4 days after `charge_on`, or after `retry_on` when set → hold; no reminder → hold; total above told by 0.01 → hold; item problem → hold; ready → create_cart; cart → create_intent; intent `requires_confirmation` → confirm; intent `succeeded` → complete; intent `requires_payment_method` with `confirmedAttempt` 1 → declined, with 2 of 2 → pause, with `retryOn` due and 1 of 2 → confirm; `processing` → nothing; `succeeded` with 1 completion 3 minutes ago → nothing, 11 minutes ago → complete, 2 completions 11 minutes ago → refund; refunded → needs_attention; order exists for the cart → adopt_order even when the switch is off
- [ ] **Step 2:** Failing Stripe client tests with a fake fetch: confirm posts `off_session=true` and header `Idempotency-Key: standing-order-run-run_1-1`; a 402 returns the declined intent; a 5xx throws; refund treats `charge_already_refunded` as done
- [ ] **Step 3: Failing integration tests** (`pp_system_default`, fake clock): a due run places one order at the planned unit price with free shipping; calling `processRun` twice, and twice at once, still gives one order; a run whose cart was already completed adopts that order; a late run is held and the next run exists; an approved-then-suspended company is paused and nothing is placed; a completion that keeps failing after the charge is refunded exactly once and ends `needs_attention`
- [ ] **Step 4:** Implement; run all three → PASS
- [ ] **Step 5:** Job `standing-orders` every 15 minutes: reminders due (Task 6), then `processRun` for runs with `charge_on <= today` or `retry_on <= today`, in sequence (a retry reuses the run's cart and PaymentIntent and raises `attempt`), one failure not stopping the rest. Test that two runs, the first throwing, still process the second
- [ ] **Step 6:** Commit `feat(backend): charge and place standing order runs`

### Task 6: Reminders and notices

**Files:** Create `utils/standing-order/events.ts`, `subscribers/standing-order-notices.ts`, `subscribers/standing-order-company-suspended.ts`; Modify `jobs/standing-orders.ts`; Test `events.unit.spec.ts`, `integration-tests/http/standing-orders/reminder.spec.ts`

**Interfaces — Produces:** metrics `Standing Order Started | Reminder | Payment Failed | Held | Paused | Canceled`, and `Standing Order Needs Attention` to `WHOLESALE_NOTIFY_EMAIL`; each with a stable `uniqueId` of event, run or order id.

`told_amount` is `estimateRun(...).total`. A `problem` at reminder time holds the run.

- [ ] **Step 1: Failing tests:** a run inside the reminder window gets `told_amount` and `reminded_at` once; the payload has items, total, ship date and account link; suspending a company pauses its orders with one Paused event; reinstating leaves them paused; a price rise after the reminder leaves `told_amount` unchanged and the run held
- [ ] **Step 2–4:** Fail, implement, pass
- [ ] **Step 5:** Commit `feat(backend): standing order reminders and notices`

### Task 7: Store API

**Files:** Create `api/store/standing-orders/{route,middlewares,validators,query-config}.ts`, `[id]/route.ts`, `[id]/{skip,pause,resume,cancel,payment-method}/route.ts`, `setup-intent/route.ts`, `workflows/standing-order/change.ts`; Modify `api/middlewares.ts`; Test `integration-tests/http/standing-orders/store.spec.ts`

**Interfaces — Produces:** `GET /store/standing-orders`, `GET|POST /store/standing-orders/:id`, `POST …/:id/skip|pause|resume|cancel|payment-method`, `POST /store/standing-orders/setup-intent`, `POST /store/standing-orders/estimate` with `{ region_id, items }` returning `{ items: { variant_id, quantity, unit }[], total }`. `POST /:id` body: `{ items?: { variant_id, quantity 1–200 }[], weeks?, day?, shipping_address? }`.

- [ ] **Step 1: Failing tests:** another company's order is 404 on every route; no token is 401; pending company is 403; editing items before `charge_on` updates the run's `told_amount` when already reminded; editing on or after `charge_on` changes the following run only; unknown, retail and sample variants are refused; `weeks: 3` and `day: 5` are refused; skip advances `next_ship_on` one cadence and marks the run skipped; resume uses `resumeShipOn`; cancel works with the switch off; a payment method of another customer is refused
- [ ] **Step 2–4:** Fail, implement, pass. Setup intents use `Modules.PAYMENT.createPaymentMethods`; ownership is checked with `listPaymentMethods`
- [ ] **Step 5:** Commit `feat(backend): standing order self-service API`

### Task 8: Admin

**Files:** Create `api/admin/standing-orders/**`, `admin/hooks/api/standing-orders.ts`, `admin/routes/standing-orders/page.tsx`, `[id]/page.tsx`, `admin/widgets/order-standing-order.tsx`; Test `integration-tests/http/standing-orders/admin.spec.ts`

- [ ] **Step 1: Failing tests:** list filters by status; detail includes runs; pause, resume and cancel change status; retry is allowed only for `held` runs with no PaymentIntent and is refused when the current total is above `told_amount`; otherwise the run goes back to `reminded` with `retry_on` today and `cart_id` cleared; a store token is refused
- [ ] **Step 2–4:** Fail, implement, pass; `npx medusa build` succeeds
- [ ] **Step 5:** Commit `feat(admin): standing orders`

### Task 9: Start one from the cart

**Files:** Create `modules/standing-orders/components/repeat-order/index.tsx`, `lib/util/standing-order.ts`, `lib/data/standing-orders.ts`; Modify `modules/cart/templates/summary.tsx`, `lib/data/cart.ts` (`initiatePaymentSession`), `modules/checkout/components/payment/index.tsx`, `messages/en-US.json`, `.env.template`, `Dockerfile`, compose files (`NEXT_PUBLIC_STANDING_ORDERS_ENABLED`); Test `lib/util/__tests__/standing-order.test.ts`

**Copy (exact):**
- Checkbox: "Repeat this order"
- Terms: "We'll charge your saved card and ship this order every {weeks} weeks, on {day}. We email you 4 days before it ships. Change, skip or cancel anytime in your account."
- Consent: "I agree to automatic charges as described."

- [ ] **Step 1: Failing tests** for `canRepeat(cart)` (approved, at least one paid non-sample item), `choiceToMetadata`, `nextDates(choice, today, 3)`
- [ ] **Step 2–4:** Fail, implement, pass. With a choice on the cart, sessions start with `data: { setup_future_usage: "off_session" }` and an older session without it is replaced
- [ ] **Step 5:** Browser check at 1280, 375 and 320 px: tick, choose, reload keeps the choice, untick clears it; axe finds nothing; a cart with only the sample box does not show it
- [ ] **Step 6:** Commit `feat(wholesale): repeat an order`

### Task 10: Account pages

**Files:** Create `account/@dashboard/standing-orders/page.tsx`, `[id]/page.tsx`, `modules/standing-orders/components/{list,detail,edit-items,schedule,card-form}/index.tsx`; Modify `account-nav`, `messages/en-US.json`; Test component logic in `lib/util/__tests__/standing-order.test.ts`

- [ ] **Step 1: Failing tests** for `runLabel(run)` and `canEdit(order, today)`
- [ ] **Step 2–4:** Fail, implement, pass: next date and total, items, skip, pause or resume, cancel with a confirmation, replace card with a Stripe setup form, past runs with order links, and the reason when paused or held
- [ ] **Step 5:** Browser check of every action at 1280 and 375 px; axe finds nothing
- [ ] **Step 6:** Commit `feat(wholesale): manage standing orders`

### Task 11: Release

**Files:** Modify `scripts/smoke-test.mjs` and its test, `docs/staging.md`, `docs/operations.md`, the parent spec's 6.8 (point to the new spec)

- [ ] **Step 1:** Smoke test: `/store/standing-orders` with the wholesale key and no token is 401
- [ ] **Step 2:** Full checks: builds, types, lint, unit, integration, storefront, wholesale, scripts
- [ ] **Step 3:** Staging with the switch on: first order with a test card (owner types it), one run brought forward by editing `next_ship_on` in the admin database, then a decline with Stripe's always-declines test card, a suspend, and a worker restart mid-run. Confirm in Stripe exactly one charge per run
- [ ] **Step 4:** Runbook in `docs/operations.md`: turn off, find a stuck run, refund
- [ ] **Step 5:** Commit `docs: standing orders runbook`. Production stays off until the spec's checklist is done
