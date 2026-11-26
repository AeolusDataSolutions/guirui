# US sales tax (Stripe Tax)

A Medusa tax provider that asks Stripe Tax for US sales tax at checkout. Three
subscribers keep Stripe's books in step: `order.placed` records the order as a
tax transaction, and `payment.refunded` and `order.canceled` reverse tax for
money returned. It is opt-in and does nothing unless `STRIPE_TAX_ENABLED=true`.

## Setup

1. In the Stripe Dashboard, activate Stripe Tax and set the head-office (origin) address.
2. Add tax registrations only in states where the business has nexus. Stripe
   collects nothing elsewhere, which is how "register only where you have nexus" works.
3. Use a secret key, or a restricted key with Tax read and write access, as `STRIPE_API_KEY`.
4. Set `STRIPE_TAX_ENABLED=true` next to the existing `STRIPE_API_KEY`, then restart the backend.
5. Point the US tax region at the provider (idempotent):
   `pnpm exec medusa exec ./src/scripts/enable-us-sales-tax.ts`
   The region's provider id becomes `tp_us-sales-tax_main`.
   A US tax region must already exist in Admin under Settings, Tax Regions.

Do steps 4 and 5 back to back. Between them, a US order is recorded in Stripe
with tax that Medusa did not collect (only a mismatch warning is logged).

## Rollback

Run the revert first, then remove the flag:

1. `US_SALES_TAX_REVERT=true pnpm exec medusa exec ./src/scripts/enable-us-sales-tax.ts`
   restores `tp_system`. It works with the flag on or off.
2. Remove `STRIPE_TAX_ENABLED` and redeploy.

With the flag removed the provider is no longer registered, so a US region that
still points at it fails every cart update. After that, refunds of orders
already recorded in Stripe are not reversed automatically: do them in the
Stripe Dashboard, or keep the flag on until refunds stop.

## Behaviour

- One Stripe request per cart state. Medusa asks for item tax and shipping tax
  in two separate calls, so the provider sends both in one calculation and
  caches the result for 10 minutes.
- The `setTaxLineContext` hook (`workflows/hooks/set-us-sales-tax-context.ts`)
  supplies each item's tax code and the items for the shipping call. It is
  registered on all three Medusa workflows that calculate tax lines:
  `updateTaxLinesWorkflow` (whole cart), `upsertTaxLinesWorkflow` (add to cart,
  add a shipping method) and `updateOrderTaxLinesWorkflow` (order edits,
  exchanges, claims, returns, draft orders). The cart context always covers the
  full cart, because the upsert hook's own `items` is only the changed subset.
  A shipping-only call that finds no context logs a warning and taxes nothing.
- Fails closed. If Stripe errors, the cart update fails instead of returning no
  tax. The customer sees one fixed message ("We couldn't calculate sales tax
  right now..."); the real error is logged as `[us-sales-tax] tax calculation
  failed`. Only an address Stripe cannot place gets an actionable message.
- A US address needs a 5-digit ZIP (or ZIP+4); address text over 100 characters
  is refused. A hook on `completeCartWorkflow.validate` blocks completing a US
  cart without a valid ZIP, so an order cannot go through untaxed.
- Discounts work because each tax line's rate is derived from Stripe's tax over
  the line amount, so Medusa scales tax with the discounted price.
- The storefront's State / Province field is free text and optional, so the
  state is normalized: "CA", "ca", "us-ca" and "California" all become CA, and
  a value that is not a US state, DC or territory is dropped. With no usable
  state, Stripe works it out from the ZIP and the tax line is named "Sales tax".
  Non-US addresses get no tax lines.
- Committing is idempotent: the order id is the Stripe reference, and the order
  metadata key `us_sales_tax_transaction_id` marks a committed order. A warning
  is logged when Stripe's tax and the order's tax differ by more than one cent
  per taxed line (shipping included).
- Metadata keys starting with `us_sales_tax_` are stripped from
  `POST /store/carts` and `POST /store/carts/:id`, because cart metadata is
  copied onto the order and a customer could otherwise forge the marker above.
- Reversals follow refunds only. Each refund becomes a partial Stripe reversal
  of the refunded amount (tax included), keyed on the refund id. The metadata
  key `us_sales_tax_reversals` maps refund ids to reversal ids, so a repeat
  does nothing. Orders with no transaction id (non-US, or placed before this
  was enabled) are skipped with a warning.
- Two events reach the same flow (`reversal-runner.ts`). `payment.refunded` is
  emitted only by the admin refund route. Cancelling a paid order refunds its
  captured payments but emits no `payment.refunded`, only `order.canceled`, so
  that subscriber reads the order's refunds and reverses them.
- Order metadata is saved with `setOrderMetadataWorkflow`, not
  `updateOrderWorkflow`, because the latter rejects canceled orders and an
  order can be canceled right after placement.

## Known gaps

- The metadata writes are a narrow read-then-write window, not a lock. Each
  writer re-reads the order's metadata just before saving, but a concurrent
  write in that gap can still be lost. The proper fix is to store these ids
  outside free-form order metadata (a module table or a link).
- Cancelling an order whose payment was never captured creates no refund, so
  nothing is reversed. The tax transaction recorded at `order.placed` stays in
  Stripe and needs a manual reversal in the Dashboard if it should not count.
- More than 10 distinct line items fails closed: Stripe paginates expanded line
  items at 10, and the `has_more` check in `stripe-parse.ts` rejects the result.
- Custom code that calls `getItemTaxLinesStep` without a `setTaxLineContext`
  hook gets default tax codes and no shipping tax. (In Medusa 2.21.2 every
  core caller runs a hook, including `update-draft-order`, which goes through
  `updateOrderTaxLinesWorkflow`.) A partial order update that touches
  only shipping methods has no items to hand over, so its shipping goes untaxed
  (with the warning above). Partial item updates only know the items they were
  given.
- Adding an item to a cart that already has a shipping method recalculates only
  the new line (Medusa passes just the changed items), and shipping tax is not
  recalculated. Per-line rates do not depend on the other lines, but in a state
  where shipping tax depends on the mix of goods, the cart's shipping tax can be
  stale until the next full refresh (an address change). The order-time commit
  uses the whole order, and a mismatch with the tax Medusa collected is logged.
  A real-flow test against stubbed Stripe confirmed this behaviour; real Stripe
  rates for mixed carts are unverified.
- Tax-inclusive price preferences are not supported: the provider assumes
  tax-exclusive prices.
- Every cart update with a US address can call Stripe, and Stripe's API limit is
  shared with payments. The Cloudflare rule in
  `infra/cloudflare/rate-limit-cart-api.sh` limits the public API
  (`/store/carts*`, `/store/payment-collections*`) to 20 requests per 10 seconds
  per IP. It does nothing until someone runs it with `--apply`. It does not
  cover the storefront's own cart actions: those are POSTs to ordinary page
  paths such as `/us/checkout`, which the Free plan cannot tell from page loads.
  See `docs/cloudflare-ingress.md`.
- Checked live on 2026-11-25 against the staging Stripe test account (Los
  Angeles head office, California registration), through this module's own
  client: API version `2026-11-18.endive` is accepted; a calculation with a
  state, with a ZIP only and with ZIP+4 all give the same tax; an unregistered
  state (Oregon) gives zero; ZIP 00000 returns `customer_tax_location_invalid`;
  commit and partial reversal work, and replaying either with the same
  idempotency key returns the same id. A reversal's `flat_amount` includes tax
  and is spread pro rata over the original lines and shipping (-1000 became
  -658, -260 and -55 plus -27 tax). On 2026-11-26 the deployed staging backend
  was checked too, with real orders paid by Stripe test cards: a California
  cart with a whisk set was taxed $5.95 and tea alone got no tax lines; each
  paid order was recorded as a Stripe tax transaction and its id saved in the
  order metadata; cancelling a paid order refunded it and reversed the
  transaction (-58.00 line, -5.95 tax). Not checked live: other states, live
  mode, tax on shipping (California does not tax it), refunds from the admin
  screen and the storefront checkout page. A live Stripe account needs its own
  head office and registrations before production.
- Refunds are reversed by amount, not by line. Stripe spreads the reversal
  across the original transaction.
- One warehouse is covered by the head-office address in the Stripe Dashboard.
  Per-request `ship_from_details` is only needed with several warehouses.
- Tax codes are mapped by product handle in `tax-codes.ts` and need CPA sign-off.
- One tax line per item and shipping method, with no per-jurisdiction breakdown.
- A cart whose items are all free gets no shipping tax, because Stripe needs at
  least one taxable line.
