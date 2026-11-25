# US sales tax (Stripe Tax)

A Medusa tax provider that asks Stripe Tax for US sales tax at checkout, plus an
`order.placed` subscriber that records each paid order as a Stripe tax
transaction so it shows up in Stripe's reports and filings. It is opt-in and
does nothing unless `STRIPE_TAX_ENABLED=true`.

## Setup

1. In the Stripe Dashboard, activate Stripe Tax and set the head-office (origin) address.
2. Add tax registrations only in states where the business has nexus. Stripe
   collects nothing elsewhere, which is how "register only where you have nexus" works.
3. Use a secret key, or a restricted key with Tax read and write access, as `STRIPE_API_KEY`.
4. Set `STRIPE_TAX_ENABLED=true` next to the existing `STRIPE_API_KEY`, then restart the backend.
5. Point the US tax region at the provider (idempotent):
   `pnpm exec medusa exec ./src/scripts/enable-us-sales-tax.ts`
   The region's provider id becomes `tp_us-sales-tax_main`. Roll back with
   `US_SALES_TAX_REVERT=true` on the same command, which restores `tp_system`.
   A US tax region must already exist in Admin under Settings, Tax Regions.

## Behaviour

- One Stripe request per cart state. Medusa asks for item tax and shipping tax
  in two separate calls, so the provider sends both in one calculation and
  caches the result for 10 minutes (500 entries). The setTaxLineContext hook in
  `src/workflows/hooks/set-us-sales-tax-context.ts` supplies the items and
  their tax codes for the shipping call.
- Fails closed. If Stripe errors, the cart update fails instead of returning no
  tax. An unusable ZIP or state returns a customer-safe message.
- Discounts work because each tax line's rate is derived from Stripe's tax over
  the line amount, so Medusa scales tax with the discounted price.
- Non-US addresses, and addresses without a ZIP or state, get no tax lines.
- Committing is idempotent: the order id is the Stripe reference, and the order
  metadata key `us_sales_tax_transaction_id` marks a committed order. A warning
  is logged when Stripe's tax and the order's tax differ by more than 1 cent.

## Known gaps

- No reversal for refunds, returns or cancellations yet. Stripe's tax
  transactions are not adjusted when an order is refunded.
- The origin address comes from the Stripe Dashboard. There is no
  `ship_from_details` yet, which matters once the LA warehouse is chosen.
- Tax codes are mapped by product handle in `tax-codes.ts` and need CPA sign-off.
- One tax line per item and shipping method, with no per-jurisdiction breakdown.
- A cart whose items are all free gets no shipping tax, because Stripe needs at
  least one taxable line.
