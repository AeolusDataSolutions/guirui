# Order Summary Declutter — Design

**Linear:** LEON-522 ([Storefront] Declutter order confirmation summary prices](https://linear.app/leon-personal/issue/LEON-522/storefront-declutter-order-confirmation-summary-prices))
**Status:** Approved (option A, 2026-12-10)
**Branch:** `test/staging-local-test` in `~/dev/guirui-staging-local-test`

## Intent and why

On the order confirmation page, the Summary block repeats prices. A quantity-1
discounted item shows the unit price and the line total as two identical
strikethrough pairs, the discount is then explained again in the totals
ledger, and a `Taxes CA$0.00` row prints even when tax is zero (user
screenshot, 2026-12-10). The totals math is correct (30 + 20 − 3 = 47); this
is a presentation duplication, not a calculation bug. The confirmation page is
a receipt: repeating the same number three times undermines confidence in it.

## Root cause (verified in code)

- `apps/storefront/src/modules/order/components/item/index.tsx:38-54` always
  renders `quantity × LineItemUnitPrice` above `LineItemPrice`. At quantity 1,
  unit price and line total are identical values.
- `line-item-price/index.tsx` and `line-item-unit-price/index.tsx` each render
  a strikethrough original/discounted pair when `total < original_total`, so
  the stack shows four price lines for one discounted item. With `tight`
  style there are no labels distinguishing the rows.
- The cart preview item already guards this:
  `modules/cart/components/item/index.tsx:160` renders the unit-price row only
  when `quantity > 1`. The order item missed the same guard.
- `apps/storefront/src/modules/common/components/cart-totals/index.tsx`
  renders the Taxes row unconditionally (lines 64-69), while the Discount row
  is conditional on a non-zero value (line 48).

## Goals

- Quantity-1 order items show exactly one price: the line total, with a
  strikethrough original only when discounted.
- Quantity > 1 order items keep the `qty × unit price` row (parity with cart
  preview) above the line total.
- Totals hide the Taxes row when `tax_total` is 0 or unset, matching the
  Discount row behavior. Non-zero tax still shows with its `data-testid`.
- No values, labels, `data-testid`s, or totals math change otherwise.

## Non-goals

- Changing `LineItemPrice`/`LineItemUnitPrice` shared components or their
  stacked tight layout (`cart-dropdown`, cart preview stay untouched).
- Changing the cart page item (full view has a legitimate separate unit-price
  column).
- Removing or reworking the Discount ledger row, subtotal semantics, or the
  email receipt (see rejected option B).
- Restyling the confirmation page container or thumbnail.

## Approaches considered

- **A (chosen): unit price only when it adds information.** Guard the
  unit-price row with `quantity > 1` in the order item; render Taxes only
  when non-zero. Mirrors the existing cart-preview guard, preserves the
  ledger identically across cart → checkout → confirmation → email.
- **B (rejected): item carries the discount, totals simplified.** Drop the
  Discount row and show a discounted subtotal. Fewer rows, but confirmation
  totals would diverge from cart/checkout/email and lose the explicit
  savings audit line — wrong trade for a receipt page.
- **C (rejected): guard only.** Hides the quantity-1 unit row but leaves the
  zero-tax row and the double-explained discount. Half the clutter remains.

## Scope and files

| File | Change |
| --- | --- |
| `apps/storefront/src/modules/order/components/item/index.tsx` | Wrap the unit-price block in `item.quantity > 1 && (...)`. Affects confirmation and account order details (shared `Items`), both receipts. |
| `apps/storefront/src/modules/order/components/item/index.spec.tsx` | New: qty-1 discounted, qty-1 undiscounted, qty-3 discounted cases. |
| `apps/storefront/src/modules/common/components/cart-totals/index.tsx` | Wrap Taxes row in `!!tax_total && (...)`, mirroring the Discount row. Affects confirmation, cart summary, checkout summary. |
| `apps/storefront/src/modules/common/components/cart-totals/index.spec.tsx` | New: zero tax hidden, unset tax hidden, non-zero tax shown. |

No backend, SDK, env, locale, or lockfile changes. Medusa prices are
displayed as-is (never divided by 100) — unchanged.

## Verification

- New Vitest specs fail before / pass after (TDD in the plan).
- Full storefront suite (`pnpm --filter @dtc/storefront run test`) and
  `typecheck` pass.
- Visual: reload the local confirmation page
  (`http://localhost:8000/ca/order/<id>/confirmed`) on the running dev server
  and confirm one price pair per item and no `Taxes CA$0.00` row; screenshot
  for the handoff.
