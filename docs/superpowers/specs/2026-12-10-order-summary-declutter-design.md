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

## Follow-up (2026-12-10): Variant A — quantity badge, no unit row

After the first implementation, the quantity > 1 case still stacked two
unlabeled strikethrough pairs (unit pair over line-total pair) in the right
cell. Both Shopify patterns were researched and mocked on a temporary preview
page: (A) Shopify-hosted checkout/Thank-you pattern — quantity badge on the
thumbnail, single line-total price, no unit row; (B) Dawn cart-style labeled
Qty/Unit/Total columns. The user chose **A**.

This supersedes two earlier decisions: the unit-price row is now removed at
**all** quantities on order items (not just quantity 1), and the
`LineItemPrice` **tight** layout changes (non-goal amended for `tight` only;
`default` style is unchanged). Variant B was rejected because at quantity 1
its Unit and Total columns repeat identical values. The hybrid "each"
caption was not chosen; unit price at quantity > 1 is implicit in the line
total, as on Shopify checkout.

Behavior by case (order confirmation and account order details):

| Case | Thumbnail | Right price |
| --- | --- | --- |
| Qty 1, discounted | no badge | ~~original~~ final, inline |
| Qty 1, undiscounted | no badge | final only |
| Qty > 1, discounted | badge with quantity | ~~original line~~ final line, inline |
| Qty > 1, undiscounted | badge with quantity | final line only |

Files: `modules/order/components/item/index.tsx` (badge, unit row and import
removed), `modules/common/components/line-item-price/index.tsx` (`tight`
renders inline; `default` untouched — `tight` consumers are the order item,
cart preview item, and cart dropdown), updated `item/index.spec.tsx`, new
`line-item-price/index.spec.tsx`. The badge reuses the existing
`product-quantity` testid. Totals (`CartTotals`) unchanged.

## Consistency rollout (2026-12-10, user direction)

The user asked for the same Shopify-checkout treatment everywhere, not just
confirmation. Cart surfaces still duplicated prices at quantity 1 (full cart:
identical unit/total pairs in separate Price and Total columns; preview:
unit block stacked over line total above quantity 1). Rollout scope:

- **Cart full item** (`modules/cart/components/item`): remove the unit-price
  column and its `Price` table header; quantity badge on the thumbnail;
  line total (inline `tight`) in the Total column. The quantity selector
  cell is unchanged.
- **Cart preview item** (checkout summary + dropdown list): remove the
  quantity>1 unit block; quantity badge on the thumbnail; inline line total.
- **Shared badge**: extract `QuantityBadge`
  (`modules/common/components/quantity-badge`) used by the order item and
  cart item so the badge markup/testid lives in one place.
- **Unchanged**: cart dropdown markup (already inline price + explicit
  "Quantity: n" label), totals math/labels, wholesale app (out of scope),
  `LineItemUnitPrice` component itself (becomes unused by retail surfaces;
  left in place), skeleton rows updated only if column counts require.

## Follow-up (2026-12-10): stale completed cart + drawer alignment

Two defects found on the live confirmation/cart pages:

1. **Completed cart lingers.** `retrieveCart` returns completed carts
   unchanged, so any completion path that bypasses the browser submit
   (API/webhook completion, tab closed mid-submit) leaves the cart cookie
   pointing at a completed cart: header count and cart page keep showing the
   purchased item. `retrieveCart` now treats a completed cart as no cart:
   it clears the cart cookie and returns `null` (callers already handle
   null — `getOrSetCart` creates a fresh cart, cart page/drawer render
   empty). Uncompleted carts are untouched.
2. **Drawer totals diverge.** The cart dropdown rendered a custom
   pre-discount "Subtotal (excl. taxes)" from `item_subtotal` alone, while
   cart/checkout/confirmation use `CartTotals` (discount row, net values).
   The dropdown now renders the same `CartTotals` (with the subscription
   discount label) and the shared `QuantityBadge` on thumbnails, replacing
   its "Quantity: n" text span — one totals story and one quantity
   treatment across every cart surface.
   Live verification then showed restricted-field retrieves
   (`getOrSetCart` fetches only `id,region_id,metadata`) omit
   `completed_at`, so the check missed there and add-to-cart posted to the
   completed cart. `retrieveCart` therefore always requests
   `completed_at` in addition to caller fields.

## Follow-up (2026-12-10): variant-correct thumbnails, badge removed from editable preview rows

Backend seed is mixed up: `teaProduct` in `apps/backend/src/scripts/
retail-catalog-v3.ts` assigns the tin+refill composite
(`guirui-tin-and-refill-cutout.webp`) to **both** variants' `images` and to
the refill variant's `thumbnail`, and the starter variant's own
`thumbnail` is null. So the refill variant itself carries the composite
image (the reported swap), and the starter variant's image list leads
with that same composite. Frontend fix is authoritative (no DB writes):

- `Thumbnail` gets `variantFormat` + `product` props. Starter tins
  (`format === "tin"`) resolve to `guirui-tin-cutout.webp` and render as
  the same composite the PDP gallery uses (background + inset cut-out).
- Refill variants (`format === "refill"`) now **override the composite**
  `item.thumbnail` too — not just the null case: the composite is the tin
  + refill art, which belongs on starter tins only. Refill lines show the
  refill-only cut-out (`refillCartridgeImage` if present, else
  `guirui-tin-and-refill-cutout.webp` is intentionally **not** used since
  that asset is the composite). `refillCartridgeImage` is the
  `refill-cartridge` asset in `@lib/retail-catalog` used by the PDP
  gallery for refill variants.
- Preview rows no longer carry a quantity badge (they're editable);
  badge remains only on order/confirmation items.

## Follow-up (2026-12-10): variant-correct thumbnails, badge removed from editable preview rows

1. **Thumbnail correctness.** Starter-tin variants (`metadata.format ===
   "tin"`) have `thumbnail: null`, and `Thumbnail`'s fallback to the
   product's other images can show refill-only (or tin-only) art on cart
   rows — exactly the reported mix-up. Thumbnails now take an optional
   `variantFormat` prop: starter-tin lines resolve to
   `/images/products/guirui-tin-cutout.webp?finish=matte-white-studio-v2`
   (which exists locally) and render as the same composite the PDP gallery
   uses (product `metadata.packshot_background` behind a scaled-down
   cut-out), sized as a small square badge-free composition. Refill lines
   keep the existing refill image behavior.
2. **No badge on editable preview rows.** Checkout preview rows are also
   editable (stepper added in the rollout), so the preview badge is removed
   there too — the stepper is the only place the number lives now. The
   `QuantityBadge` component is retained for order/confirmation items
   only (read-only surfaces).
3. **Spacing/proportion.** Preview row spacing matches the new compact
   stepper (same control as PDP/cart/drawer), and the drawer no longer
   reserves a stray badge under its thumbnail. The stepper itself keeps
   the PDP's proportions (border box, w-11 buttons, min-w-9 output) on all
   surfaces.

## Follow-up (2026-12-10): one quantity stepper everywhere; badge only where quantity isn't shown

The drawer/cart quantity `<select>` dropdowns and the PDP ± stepper were
three different controls, and the quantity badge duplicated the number
wherever an editor already displayed it (it also rendered misplaced in the
drawer, whose thumbnail link isn't a positioned flex box). Consolidation:

- Extract the PDP stepper as shared `QuantityStepper`
  (`modules/common/components/quantity-stepper`): bordered box, −/+ buttons
  (`Decrease quantity` / `Increase quantity` aria-labels, overridable per
  item), centered `<output>`, min 1, max and disabled passed by callers.
- PDP uses it inside its existing fieldset (still disabled while
  subscribing, value forced to 1 there as today); cart page full item and
  cart drawer use it for one-time items (subscription lines keep the fixed
  "1" display, no editor).
- `QuantityBadge` remains only on read-only surfaces where quantity is
  otherwise invisible: checkout preview items and order/confirmation items.
  It is removed from the cart page full item and the cart drawer.

## Follow-up (2026-12-10): compact cart totals, Dawn-style cart list, mixed carts

1. **Compact totals on cart surfaces.** Full `CartTotals` (shipping/discount/
   taxes/total rows) is misleading before delivery method and tax address are
   known — a pre-checkout "Total" that checkout revises. `CartTotals` gains a
   `compact` variant: single net subtotal row (`item_subtotal −
   discount_subtotal`) plus "Shipping & taxes calculated at checkout" caption.
   Used by the cart drawer and cart page summary; checkout and confirmation
   keep the full ledger.
2. **Cart page list layout.** The full cart item's table-cell row (with its
   column headers) becomes a Dawn-style list: thumbnail with quantity badge,
   title/variant/subscription label, quantity controls and remove, line
   price at right. No Item/Quantity/Total header row. Preview items keep
   their table-row structure (checkout summary tables).
3. **Mixed carts (LEON-523).** `checkAddToCart` no longer blocks adds:
   carts may hold one-time items and multiple subscriptions for browsing.
   Checkout separates them at the address step (see LEON-523 design): a
   server-action split creates one subscription-only cart per subscription
   line (attach + pricing sync applied), removes subscription lines from the
   original cart, and queues the resulting carts (subscriptions first) in a
   pending-cart cookie. Each subscription completes through the existing
   single-item plugin flow; the one-time cart completes last. The checkout
   mixed-cart notice copy is updated to describe the automatic split.
