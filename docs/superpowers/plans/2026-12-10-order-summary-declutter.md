# Order Summary Declutter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop the order confirmation Summary from repeating prices: hide the unit-price row at quantity 1 and hide the Taxes row when tax is zero.

**Architecture:** Two independent one-condition presentation fixes in the Next.js storefront, each pinned by a new co-located Vitest spec written first. The order item mirrors the existing cart-preview guard (`quantity > 1`); `CartTotals` mirrors its own Discount-row conditional for Taxes. No shared price components, data fetching, or totals math change.

**Tech Stack:** TypeScript / React (Next.js 15 storefront), Vitest + Testing Library (jsdom), pnpm 9.15.2, Node 22 (`/opt/homebrew/opt/node@22/bin` first on PATH — the default `node` on this machine is v26 and violates the repo engines `>=22.22.0 <23`).

**Spec:** `docs/superpowers/specs/2026-12-10-order-summary-declutter-design.md` (Linear LEON-522)

## Global Constraints

- Branch: `test/staging-local-test` in `~/dev/guirui-staging-local-test`; do not switch branches or worktrees.
- Medusa prices are displayed as-is — never divide by 100 (existing `convertToLocale` usage stays).
- Keep every existing `data-testid` and `data-value` attribute; only conditional rendering changes.
- Use existing design tokens/classes only (`text-ink-muted`, `tabular-nums`, etc.); no new colors, fonts, or arbitrary values.
- Run pnpm with `--frozen-lockfile` semantics already installed; do not edit any lockfile, `.env*` file, or `package.json`.
- Commit style in this repo: conventional, e.g. `fix(storefront): ...`. One commit per task.

## Review Focus

1. Quantity 1, no discount: item must show the price exactly once (today the identical unit price and line total stack twice).
2. Quantity 1, discounted (the reported screenshot): exactly one strikethrough pair (`product-original-price` + `product-price`); no `product-unit-*` testids; ledger Discount row still reconciles 30 + 20 − 3 = 47.
3. Quantity > 1, discounted: unit row must still render with unit amounts = `total / quantity` / `original_total / quantity` (no division-by-zero risk — the row only renders when quantity > 1).
4. `tax_total` = 0 or undefined in cart/checkout/confirmation: Taxes row and `cart-taxes` testid absent; `tax_total` > 0: row present with correct `data-value` (taxed-region checkout regression guard).
5. Totals values unchanged in all cases: subtotal/shipping/discount/total render identical amounts before and after.

## File Structure

- Modify: `apps/storefront/src/modules/order/components/item/index.tsx` — order line item row used by confirmation and account order details.
- Create: `apps/storefront/src/modules/order/components/item/index.spec.tsx` — render tests for the quantity guard.
- Modify: `apps/storefront/src/modules/common/components/cart-totals/index.tsx` — totals ledger shared by confirmation, cart summary, checkout summary.
- Create: `apps/storefront/src/modules/common/components/cart-totals/index.spec.tsx` — render tests for the zero-tax hide.

---

### Task 1: Hide duplicate unit-price row at quantity 1 on order items

**Files:**
- Modify: `apps/storefront/src/modules/order/components/item/index.tsx:36-55`
- Test: `apps/storefront/src/modules/order/components/item/index.spec.tsx`

**Interfaces:**
- Consumes: `ItemProps = { item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem; currencyCode: string }` (unchanged).
- Produces: no interface change. Tests assert on existing testids from `LineItemPrice`/`LineItemUnitPrice`: `product-price`, `product-original-price`, `product-unit-price`, `product-unit-original-price`.

- [ ] **Step 1: Write the failing test**

Create `apps/storefront/src/modules/order/components/item/index.spec.tsx`:

```tsx
import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import Item from "./index"

vi.mock("@modules/products/components/thumbnail", () => ({
  default: () => <div data-testid="thumbnail" />,
}))

const makeItem = (overrides: Record<string, unknown> = {}) =>
  ({
    id: "line_1",
    product_title: "Roasted Hojicha",
    variant: { title: "Refillable Tin + 30g Refill" },
    thumbnail: null,
    quantity: 1,
    total: 27,
    original_total: 30,
    ...overrides,
  }) as unknown as HttpTypes.StoreOrderLineItem

const renderItem = (item: HttpTypes.StoreOrderLineItem) =>
  render(
    <table>
      <tbody>
        <Item item={item} currencyCode="usd" />
      </tbody>
    </table>
  )

describe("order Item price rows", () => {
  it("shows only the line total at quantity 1 when discounted", () => {
    renderItem(makeItem())

    expect(screen.queryByTestId("product-unit-price")).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("product-unit-original-price")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("product-original-price")).toHaveTextContent(
      "$30.00"
    )
    expect(screen.getByTestId("product-price")).toHaveTextContent("$27.00")
  })

  it("shows only the line total at quantity 1 when not discounted", () => {
    renderItem(makeItem({ total: 30, original_total: 30 }))

    expect(screen.queryByTestId("product-unit-price")).not.toBeInTheDocument()
    expect(screen.getByTestId("product-price")).toHaveTextContent("$30.00")
  })

  it("shows unit prices above the line total when quantity is greater than 1", () => {
    renderItem(makeItem({ quantity: 3, total: 81, original_total: 90 }))

    expect(screen.getByTestId("product-unit-original-price")).toHaveTextContent(
      "$30.00"
    )
    expect(screen.getByTestId("product-unit-price")).toHaveTextContent("$27.00")
    expect(screen.getByTestId("product-price")).toHaveTextContent("$81.00")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/modules/order/components/item/index.spec.tsx`
Expected: FAIL — the two quantity-1 cases find `product-unit-price` present.

- [ ] **Step 3: Guard the unit-price block with `quantity > 1`**

In `apps/storefront/src/modules/order/components/item/index.tsx`, replace the unit-price span (currently lines 38-47):

```tsx
          <span className="flex gap-x-1 text-xs text-ink-muted">
            <Text className="text-ink-muted">
              <span data-testid="product-quantity">{item.quantity}</span>x{" "}
            </Text>
            <LineItemUnitPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
            />
          </span>
```

with the same span wrapped in the quantity guard (mirrors `modules/cart/components/item/index.tsx:160`):

```tsx
          {item.quantity > 1 && (
            <span className="flex gap-x-1 text-xs text-ink-muted">
              <Text className="text-ink-muted">
                <span data-testid="product-quantity">{item.quantity}</span>x{" "}
              </Text>
              <LineItemUnitPrice
                item={item}
                style="tight"
                currencyCode={currencyCode}
              />
            </span>
          )}
```

Leave `LineItemPrice` and everything else untouched. Do not modify the shared `LineItemPrice`/`LineItemUnitPrice` components.

- [ ] **Step 4: Run test to verify it passes**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/modules/order/components/item/index.spec.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/order/components/item/index.tsx apps/storefront/src/modules/order/components/item/index.spec.tsx
git commit -m "fix(storefront): hide duplicate unit price on quantity-1 order items"
```

---

### Task 2: Hide the Taxes row when tax is zero

**Files:**
- Modify: `apps/storefront/src/modules/common/components/cart-totals/index.tsx:64-69`
- Test: `apps/storefront/src/modules/common/components/cart-totals/index.spec.tsx`

**Interfaces:**
- Consumes: `CartTotalsProps = { totals: { total?; subtotal?; tax_total?; currency_code; item_subtotal?; shipping_subtotal?; discount_subtotal? }; discountLabel?: string }` (unchanged).
- Produces: no interface change. Tests assert on existing testids `cart-taxes`, `cart-discount`, `cart-total`.

- [ ] **Step 1: Write the failing test**

Create `apps/storefront/src/modules/common/components/cart-totals/index.spec.tsx`:

```tsx
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import CartTotals from "./index"

type TotalsOverrides = Partial<{
  currency_code: string
  item_subtotal: number
  shipping_subtotal: number
  discount_subtotal: number
  tax_total: number | undefined
  total: number
}>

const makeTotals = (overrides: TotalsOverrides = {}) => ({
  currency_code: "usd",
  item_subtotal: 30,
  shipping_subtotal: 20,
  discount_subtotal: 3,
  tax_total: 0,
  total: 47,
  ...overrides,
})

describe("CartTotals taxes row", () => {
  it("hides the taxes row when tax_total is 0", () => {
    render(<CartTotals totals={makeTotals()} />)

    expect(screen.queryByTestId("cart-taxes")).not.toBeInTheDocument()
    expect(screen.getByTestId("cart-discount")).toHaveTextContent("- $3.00")
    expect(screen.getByTestId("cart-total")).toHaveTextContent("$47.00")
  })

  it("hides the taxes row when tax_total is undefined", () => {
    render(<CartTotals totals={makeTotals({ tax_total: undefined })} />)

    expect(screen.queryByTestId("cart-taxes")).not.toBeInTheDocument()
  })

  it("shows the taxes row when tax_total is greater than 0", () => {
    render(<CartTotals totals={makeTotals({ tax_total: 2.5, total: 49.5 })} />)

    expect(screen.getByTestId("cart-taxes")).toHaveAttribute(
      "data-value",
      "2.5"
    )
    expect(screen.getByTestId("cart-taxes")).toHaveTextContent("$2.50")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/modules/common/components/cart-totals/index.spec.tsx`
Expected: FAIL — the zero/unset cases find `cart-taxes` present.

- [ ] **Step 3: Render the Taxes row only when `tax_total` is truthy**

In `apps/storefront/src/modules/common/components/cart-totals/index.tsx`, replace the Taxes row (currently lines 64-69):

```tsx
        <div className="flex justify-between gap-3">
          <span>Taxes</span>
          <span data-testid="cart-taxes" data-value={tax_total || 0}>
            {convertToLocale({ amount: tax_total ?? 0, currency_code })}
          </span>
        </div>
```

with the same row wrapped in the same conditional pattern the Discount row uses at line 48:

```tsx
        {!!tax_total && (
          <div className="flex justify-between gap-3">
            <span>Taxes</span>
            <span data-testid="cart-taxes" data-value={tax_total || 0}>
              {convertToLocale({ amount: tax_total ?? 0, currency_code })}
            </span>
          </div>
        )}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/modules/common/components/cart-totals/index.spec.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/common/components/cart-totals/index.tsx apps/storefront/src/modules/common/components/cart-totals/index.spec.tsx
git commit -m "fix(storefront): hide zero-value taxes row in cart totals"
```

---

### Task 3: Full-storefront verification

**Files:** none modified (verification only; no commit unless a step forces an unrelated fix, which must be reported, not silently committed).

- [ ] **Step 1: Run both new specs together**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/modules/order/components/item/index.spec.tsx src/modules/common/components/cart-totals/index.spec.tsx`
Expected: PASS (6 tests).

- [ ] **Step 2: Run the full storefront suite and typecheck**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront run test`
Expected: PASS (node lib tests + all Vitest specs).
Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront run typecheck`
Expected: PASS (`tsc --noEmit`, no output).

- [ ] **Step 3: Verify the running confirmation page no longer duplicates prices**

The dev server from the worktree setup is still running on Node 22 (`pnpm run dev`, background). Get the latest local order and region:

```bash
docker exec dtc-dev-postgres psql -U postgres -d dtc_store_dev -t -A -c "SELECT id FROM \"order\" ORDER BY created_at DESC LIMIT 1;"
```

Then, using that order's region code (screenshot order is `ca`):

```bash
curl -s "http://localhost:8000/ca/order/<order-id>/confirmed" | grep -c 'product-unit-price'
curl -s "http://localhost:8000/ca/order/<order-id>/confirmed" | grep -c '>Taxes<'
```

Expected: both counts `0` (before the fix both were ≥ 1). If the page does not reflect the change, the dev server did not hot-reload — restart it with `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm run dev` in the worktree root and re-check. Report the screenshot/HTML evidence in the task summary.

- [ ] **Step 4: Confirm clean tree**

Run: `git status --short`
Expected: no modified or untracked files (env files are gitignored; wholesale-generated `AGENTS.md`/`CLAUDE.md` from dev startup must not be staged — delete them if regenerated and note it).

---

## Consistency rollout (2026-12-10): Variant A on cart surfaces

### Task 7: Shared QuantityBadge + cart full/preview unification

**Files:**
- Create: `apps/storefront/src/modules/common/components/quantity-badge/index.tsx`
- Modify: `apps/storefront/src/modules/order/components/item/index.tsx` (use shared badge, behavior identical)
- Modify: `apps/storefront/src/modules/cart/components/item/index.tsx` (badge on thumbnail link; remove full unit-price cell and preview unit block; remove `LineItemUnitPrice` import if now unused)
- Modify: `apps/storefront/src/modules/cart/templates/items.tsx` (remove `Price` header cell)
- Modify if column counts require: `apps/storefront/src/modules/skeletons/components/skeleton-line-item/index.tsx`
- Test: create `apps/storefront/src/modules/cart/components/item/index.spec.tsx`; update `apps/storefront/src/modules/cart/templates/index.spec.tsx` only if it asserts the Price header/unit cells (read it first)

**Interfaces:**
- Produces: `QuantityBadge({ quantity }: { quantity: number })` — renders nothing at quantity ≤ 1; otherwise the existing badge span (`role="img"`, `aria-label="Quantity N"`, inner `data-testid="product-quantity"`). Same classes as the order item's inline badge.
- Cart item: no `product-unit-price`/`product-unit-original-price` in either `full` or `preview` type at any quantity; `product-quantity` badge present exactly when quantity > 1; `product-price`/`product-original-price` from `LineItemPrice` unchanged.

- [ ] **Step 1: Write failing cart item tests.** Follow `modules/cart/templates/index.spec.tsx` precedent for rendering (CartStatus provider/mocks for `useCartStatus`, Thumbnail handling). Cases: full qty-1 discounted (no badge, no unit testids, price pair present), full qty-3 discounted (badge `3`, no unit testids, line pair $90/$81), preview qty-3 discounted (badge present, no unit testids, line pair present). Render inside `<table><tbody>` like the order item spec.
- [ ] **Step 2: Run red** (new spec fails: unit testids present / badge missing).
- [ ] **Step 3: Implement.** Create `QuantityBadge`; switch order item to it; in cart item add `relative` to the thumbnail link classes and `<QuantityBadge quantity={item.quantity} />` inside the link after `Thumbnail`; delete the full unit-price `Table.Cell` and the preview quantity>1 unit block; remove the now-unused import. In `items.tsx` delete the `Price` `Table.HeaderCell`. Check `SkeletonLineItem` cell count against the new 4-cell rows and adjust only if it renders a unit-price cell.
- [ ] **Step 4: Run green** (new cart item spec, order item spec, cart page spec, quantity-badge behavior covered via both item specs).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/common/components/quantity-badge/index.tsx apps/storefront/src/modules/order/components/item/index.tsx apps/storefront/src/modules/cart/components/item/index.tsx apps/storefront/src/modules/cart/components/item/index.spec.tsx apps/storefront/src/modules/cart/templates/items.tsx apps/storefront/src/modules/cart/templates/index.spec.tsx apps/storefront/src/modules/skeletons/components/skeleton-line-item/index.tsx
git commit -m "feat(storefront): quantity badge and single line total on cart items"
```

(Adjust the add list to files actually changed; never stage wholesale-generated files.)

### Task 8: Rollout verification

- [ ] **Step 1:** Full storefront suite `pnpm --filter @dtc/storefront run test` and `pnpm --filter @dtc/storefront run typecheck` — expected PASS; report unrelated failures by name if any.
- [ ] **Step 2:** `git status --short` clean (except deleted/restored wholesale-generated files, noted). Orchestrator visually verifies cart page + checkout summary in the connected Chrome and finishes the guest-subscription e2e on the confirmation page.

### Task 9: Clear completed carts + align cart drawer totals/badge

**Files:**
- Modify: `apps/storefront/src/lib/data/cart.ts` (`retrieveCart`)
- Modify: `apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx`
- Test: `apps/storefront/src/lib/data/cart.spec.ts` (extend `retrieveCart` cases following its existing mocks); update any cart-dropdown spec assertions on the removed quantity span/subtotal row (search first)

**Interfaces:**
- `retrieveCart` returns `null` and clears the cart cookie (`removeCartId()`, failures swallowed) when the fetched cart has `completed_at` set; otherwise behavior identical.
- Drawer totals block uses `<CartTotals totals={cartState} discountLabel={getCartDiscountLabel(cartState)} />` in place of the custom subtotal row; drawer thumbnails render `<QuantityBadge quantity={item.quantity} />` inside the (now `relative`) thumbnail link; the "Quantity: n" span is removed.

- [ ] **Step 1: Failing tests.** `retrieveCart`: mocked fetch returns a cart with `completed_at` set → resolves `null` and `removeCartId` called; uncompleted cart returns as today (existing cases). Drawer spec (if present): quantity badge testid present at quantity 3, `cart-item-quantity` text absent, `cart-subtotal` value is the pre-discount `item_subtotal` (CartTotals semantics) and discount row renders for a discounted cart.
- [ ] **Step 2: Run red** (cart.spec + dropdown spec if present).
- [ ] **Step 3: Implement.** (a) In `retrieveCart`'s `.then`, before the wholesale-handle check: if `cart.completed_at`, `await removeCartId().catch(() => undefined)` and return `null`. (b) Drawer: import `CartTotals`, `QuantityBadge`, `getCartDiscountLabel`; add `relative` to the thumbnail link className and render the badge after `Thumbnail`; delete the quantity span; replace the subtotal row div with `<CartTotals totals={cartState} discountLabel={getCartDiscountLabel(cartState)} />`; delete the now-unused `subtotal` const and `convertToLocale` import if unused elsewhere in the file.
- [ ] **Step 4: Run green** (affected specs + full storefront suite + typecheck).
### Task 15: Override composite thumbnail on refill variants

**Files:**
- Modify: `apps/storefront/src/modules/products/components/thumbnail/index.tsx` (refill variant overrides composite thumbnail to the refill-only asset)
- Modify: `apps/storefront/src/modules/cart/components/item/index.tsx` (pass `variantFormat`/`product` as in Task 14 — already wired)
- Test: `apps/storefront/src/modules/cart/components/item/index.spec.tsx`, `apps/storefront/src/modules/layout/components/cart-dropdown/index.spec.tsx` (refill variant with composite thumbnail → refill-only src; starter tin with null thumbnail → tin composite as before)

**Interfaces:**
- `Thumbnail` behavior for `variantFormat === "refill"`: if `item.thumbnail` is null **or** points at the composite (`guirui-tin-and-refill-cutout.webp`), resolve to `/images/products/guirui-refill-cutout.webp?finish=matte-white-studio-v2` (via `resolveProductImage`, so the cache-busting query is consistent). No composite background on refills. Existing non-tin/non-refill behavior unchanged.
- `variantFormat === "tin"` unchanged from Task 14 (tin composite with packshot background).

- [ ] **Step 1: Failing tests.** Refill variant with `thumbnail = ".../guirui-tin-and-refill-cutout.webp"` → asserts image src contains `guirui-refill-cutout.webp` (and not the composite path); starter tin unchanged. Run red (cart item + drawer specs).
- [ ] **Step 2: Implement** the refill override branch in Thumbnail (resolve via `resolveProductImage("/images/products/guirui-refill-cutout.webp")`). Run green (affected specs + full storefront suite + typecheck).
- [ ] **Step 3: Commit**

```bash
git add apps/storefront/src/modules/products/components/thumbnail/index.tsx apps/storefront/src/modules/cart/components/item/index.spec.tsx apps/storefront/src/modules/layout/components/cart-dropdown/index.spec.tsx
git commit -m "fix(storefront): refill variants use the refill-only cutout thumbnail"
```

(Backend catalog-seed correction is a separate follow-up, out of scope for this frontend fix.)

### Task 17: Enrich starter-tin line items with product metadata for the composite thumbnail

**Files:**
- Modify: `apps/storefront/src/lib/data/cart.ts` (`retrieveCart`: when a line is a starter-tin variant and `variant.product` lacks `metadata.packshot_background`, fetch the full product (`/store/products/${id}` with `fields=id,handle,metadata,*images`) and merge it onto `item.variant.product`; dedupe by product id and swallow per-product failures)
- Modify: `apps/storefront/src/modules/cart/components/item/index.tsx` (details controls gap: `mt-2 flex gap-3 items-center` instead of `gap-2 small:gap-[3px]`)
- Test: `apps/storefront/src/lib/data/cart.spec.ts` (tin item with `variant.product: {id}` triggers product fetch and merged metadata/images; refill-only items do not fetch)

**Interfaces:**
- Produces: `retrieveCart` returns items whose `variant.product` includes full `metadata`/`images` for starter-tin lines, so `Thumbnail`'s `getPackshotBackground(product)` resolves and the composite renders. Non-tin items and items already carrying the background incur no extra fetch.

- [ ] **Step 1: Failing tests.** Cart with tin item (`variant.metadata.format = "tin"`, `variant.product = { id: "prod_tin" }`): mock product retrieve returns `metadata.packshot_background`; assert `/store/products/prod_tin` fetched and merged `variant.product.metadata.packshot_background` present. Refill item with composite thumbnail: no product fetch.
- [ ] **Step 2: Run red** (cart spec).
- [ ] **Step 3: Implement** per Interfaces + controls gap change.
- [ ] **Step 4: Run green** (cart spec + cart page/drawer specs + typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/lib/data/cart.ts apps/storefront/src/lib/data/cart.spec.ts apps/storefront/src/modules/cart/components/item/index.tsx
git commit -m "fix(storefront): enrich starter-tin line items for composite thumbnails"
```

**Files:**
- Modify: `apps/storefront/src/modules/products/components/thumbnail/index.tsx` (optional `variantFormat?: string` + composite render for starter tins)
- Modify: `apps/storefront/src/modules/cart/components/item/index.tsx` (pass `variantFormat` from `item.variant?.metadata?.format`; remove badge from preview thumbnail link too; full row already badge-less)
- Modify: `apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx` (no badge — Task 13 already did this; just pass variantFormat through `Thumbnail`)
- Test: `apps/storefront/src/modules/cart/components/item/index.spec.tsx` (preview starter-tin shows composite src, no badge; preview qty>1 one-time still no badge now), `apps/storefront/src/modules/layout/components/cart-dropdown/index.spec.tsx` (composite for starter tin)

**Interfaces:**
- `Thumbnail` gains optional `variantFormat?: string | null`. When `"tin"`, if the resolved image is missing (thumbnail null), use the known tin cutout path with `?finish=matte-white-studio-v2`; render the composite (background + cut-out inset) whenever `variantFormat === "tin"` and `getPackshotBackground(item.variant?.product)` is available. Composite background path is validated by the existing `imagePath` guard. No other behavior change (refill variant still `refillCartridgeImage` for PDP gallery consistency).

- [ ] **Step 1: Failing tests.** Preview row for a starter-tin item (variant.metadata.format "tin", variant.thumbnail null) asserts image src contains `guirui-tin-cutout.webp` and no `product-quantity` testid; one-time preview at qty>1 asserts no badge. Drawer starter-tin case likewise (composite present, no badge).
- [ ] **Step 2: Run red** (cart item + drawer specs).
- [ ] **Step 3: Implement** the thumbnail composite + variantFormat prop and pass it in cart item (both full and preview) and drawer; remove the preview badge branch (keep full row unchanged). Reuse `getPackshotBackground` from `@lib/util/packshot`.
- [ ] **Step 4: Run green** (affected specs + full storefront suite + typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/products/components/thumbnail/index.tsx apps/storefront/src/modules/cart/components/item/index.tsx apps/storefront/src/modules/cart/components/item/index.spec.tsx apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx apps/storefront/src/modules/layout/components/cart-dropdown/index.spec.tsx
git commit -m "fix(storefront): variant-correct thumbnails and no badge on editable preview rows"
```

**Files:**
- Create: `apps/storefront/src/modules/common/components/quantity-stepper/index.tsx`
- Modify: `apps/storefront/src/modules/products/components/product-actions/index.tsx` (use shared stepper inside existing fieldset)
- Modify: `apps/storefront/src/modules/cart/components/item/index.tsx` (full: stepper replaces select, no badge on thumbnail; preview unchanged incl. badge)
- Modify: `apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx` (stepper replaces select, badge removed from thumbnail link)
- Test: `product-actions` spec, cart item spec, cart page spec, drawer spec (update stepper interactions/assertions)

**Interfaces:**
- Produces: `QuantityStepper({ value, onChange, max = 10, disabled, decreaseLabel = "Decrease quantity", increaseLabel = "Increase quantity", outputLabel = "Quantity", className })` rendering the PDP box exactly (`inline-flex h-control items-center border border-mist` + className, `w-11` buttons with `enabled:hover:bg-paper-deep disabled:opacity-40`, output `min-w-9 text-center text-sm tabular-nums`). Decrease disabled at ≤1, increase at ≥max. Cart callers pass item-specific labels (`Decrease quantity for ${itemName}` etc.) and output label `Quantity for ${itemName}`.

- [ ] **Step 1: Failing tests.** Cart item full: quantity-3 one-time renders stepper buttons (no select, no badge on thumbnail); preview qty-3 still badge, no stepper. Drawer: one-time stepper Increase calls `updateLineItem` with quantity+1 (replace the select-change assertion), subscription shows fixed 1/no buttons. PDP spec: existing stepper interaction tests must pass against the shared component (labels preserved) — run first to confirm they pin current behavior before refactor.
- [ ] **Step 2: Run red** (cart item + drawer specs).
- [ ] **Step 3: Implement** the shared component (extract PDP markup verbatim), wire PDP (fieldset/legend/disabled semantics unchanged; ritual border via className), cart full (onChange → existing `changeQuantity`, `maxQuantity` as max, `disabled={updating}`, remove badge from full thumbnail link, remove `CartItemSelect` import), drawer (same via `CartDrawerQuantityControl`, max 10, remove badge + `relative` from thumbnail link). Badge stays in preview item and order item only.
- [ ] **Step 4: Run green** (affected specs + full storefront suite + typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/common/components/quantity-stepper/index.tsx apps/storefront/src/modules/products/components/product-actions/index.tsx apps/storefront/src/modules/cart/components/item/index.tsx apps/storefront/src/modules/cart/components/item/index.spec.tsx apps/storefront/src/modules/cart/templates/index.spec.tsx apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx apps/storefront/src/modules/layout/components/cart-dropdown/index.spec.tsx
git commit -m "feat(storefront): shared quantity stepper, badge only where quantity is hidden"
```

(Adjust add list to actuals. Orchestrator visually verifies PDP/cart/drawer steppers in Chrome.)

(Adjust add list to actual files incl. any dropdown spec updated. Orchestrator visually verifies cart page (empty after completion), drawer totals, and confirmation in Chrome.)

### Task 10: Compact cart totals variant

**Files:**
- Modify: `apps/storefront/src/modules/common/components/cart-totals/index.tsx` (+ its spec)
- Modify: `apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx` (use `variant="compact"`)
- Modify: `apps/storefront/src/modules/cart/templates/summary.tsx` (use `variant="compact"`)

**Interfaces:**
- Produces: `CartTotalsProps.variant?: "full" | "compact"` (default `"full"`, behavior unchanged). Compact renders one row: label `Subtotal`, value `item_subtotal − discount_subtotal` (clamped ≥ 0) with `data-testid="cart-subtotal"` and `data-value` = net amount, plus caption `Shipping & taxes calculated at checkout`. No shipping/discount/taxes/total rows or dividers in compact mode.

- [ ] **Step 1: Failing tests** in the existing cart-totals spec: compact renders net subtotal + caption and none of `cart-shipping`/`cart-discount`/`cart-taxes`/`cart-total`; compact with a discount nets it out; full-mode cases unchanged.
- [ ] **Step 2: Run red.**
- [ ] **Step 3: Implement** the variant branch in CartTotals; switch drawer + cart summary to `variant="compact"` (keep their discount-label plumbing harmless — compact ignores it). Update drawer/cart-page spec assertions that assumed gross subtotal `data-value` to net values.
- [ ] **Step 4: Run green** (cart-totals + drawer + cart page specs, typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/common/components/cart-totals/index.tsx apps/storefront/src/modules/common/components/cart-totals/index.spec.tsx apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx apps/storefront/src/modules/cart/templates/summary.tsx
git commit -m "feat(storefront): compact subtotal-only totals for cart surfaces"
```

(Adjust add list to actuals incl. any spec touched.)

### Task 11: Dawn-style cart page list layout

**Files:**
- Modify: `apps/storefront/src/modules/cart/templates/items.tsx` (no table/headers; heading + rows)
- Modify: `apps/storefront/src/modules/cart/components/item/index.tsx` (full mode only: div grid layout, no `Table.Cell` semantics; preview mode unchanged)
- Test: cart item spec + cart page spec (update wrappers/assertions as needed)

**Interfaces:**
- Full item row: grid `[thumbnail+QuantityBadge | title/variant/subscription label + quantity controls + remove + error | line price right]`, all existing testids preserved (`product-title`, `product-variant`, `product-select-button`, `subscription-fixed-quantity`, `product-delete-button`, `product-error-message`, price testids from `LineItemPrice`). No `Item/Quantity/Total` header row on the cart page. Preview rendering byte-identical.

- [ ] **Step 1: Failing/updated tests:** cart item spec full-mode cases render without table ancestors (adjust wrapper), assert badge/price/controls; cart page spec still finds quantity select by accessible name and updates quantity (existing behavior).
- [ ] **Step 2: Run red.**
- [ ] **Step 3: Implement** the full-mode div layout (responsive: stack controls under details on small screens, price top-right; reuse existing tokens/spacing). Items template renders rows in a divided list with the existing Cart heading.
- [ ] **Step 4: Run green** (cart item + cart page + order item specs, typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/cart/components/item/index.tsx apps/storefront/src/modules/cart/components/item/index.spec.tsx apps/storefront/src/modules/cart/templates/items.tsx apps/storefront/src/modules/cart/templates/index.spec.tsx
git commit -m "feat(storefront): Dawn-style cart list layout"
```

(Adjust add list to actuals.)

### Task 12: Relax add-to-cart subscription conflicts

**Files:**
- Modify: `apps/storefront/src/lib/util/subscriptions.ts` (`checkAddToCart`, `describeCartIssue` mixed copy)
- Test: `apps/storefront/src/lib/util/__tests__/subscriptions.test.ts`

**Interfaces:**
- `checkAddToCart` always returns `null` (mixed/multiple-subscription carts are allowed in the cart; separation happens at checkout — see LEON-523 Task 9 split). `describeCartConflict` left in place (now unreachable from PDP) or removed only if it becomes unused elsewhere — check usages first. `describeCartIssue("mixed_cart")` copy becomes: "Subscriptions check out separately. Continue and we'll separate your subscription from the other items when you check out."

- [ ] **Step 1: Failing tests:** update `checkAddToCart` cases (subscription present + one-time add → null; plain items + subscription add → null; multiple subscriptions → null).
- [ ] **Step 2: Run red** (`node --test src/lib/util/__tests__/subscriptions.test.ts` from apps/storefront).
- [ ] **Step 3: Implement** + copy change; update any other test asserting the old copy.
- [ ] **Step 4: Run green** (util tests + storefront typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/lib/util/subscriptions.ts apps/storefront/src/lib/util/__tests__/subscriptions.test.ts
git commit -m "feat(storefront): allow mixed carts, split at checkout"
```

(split-at-checkout is LEON-523 Task 9 in its plan; this task only removes the add-time block.)

### Task 9b: Always fetch `completed_at` in `retrieveCart`

Discovered live: `getOrSetCart` calls `retrieveCart(undefined, "id,region_id,metadata")` — with restricted fields the API omits `completed_at`, so the Task 9 completion check missed and add-to-cart posted line items to the completed cart (400). Fix inside `retrieveCart`: ensure `completed_at` is always among requested fields (append `+completed_at` when absent, alongside the existing `sales_channel` append logic) so restricted-field callers get the same completed-cart handling.

- [ ] **Step 1: Failing test** in `cart.spec.ts`: `retrieveCart` with restricted fields where the mocked fetch returns a completed cart → still `null` + cookie cleared, and the outgoing query fields include `completed_at`.
- [ ] **Step 2: Run red**, implement the fields append, **run green** (cart spec + cart page/dropdown specs + typecheck).
- [ ] **Step 3: Commit**

```bash
git add apps/storefront/src/lib/data/cart.ts apps/storefront/src/lib/data/cart.spec.ts
git commit -m "fix(storefront): always fetch completed_at when retrieving carts"
```

---

## Follow-up (2026-12-10): Variant A — quantity badge + inline line total

User chose the Shopify Thank-you mock variant over Dawn-style columns. See the
spec addendum. Two TDD tasks; `CartTotals` unchanged.

### Task 4: Quantity badge on order thumbnails, remove unit-price row entirely

**Files:**
- Modify: `apps/storefront/src/modules/order/components/item/index.tsx`
- Modify: `apps/storefront/src/modules/order/components/item/index.spec.tsx`

**Interfaces:**
- Consumes: `ItemProps` (unchanged).
- Produces: badge span with `data-testid="product-quantity"` (same testid the removed unit row carried) rendered only when `quantity > 1`; no `product-unit-price` / `product-unit-original-price` testids anywhere in this component.

- [ ] **Step 1: Update the failing tests**

In `index.spec.tsx`: in the two quantity-1 tests add
`expect(screen.queryByTestId("product-quantity")).not.toBeInTheDocument()`.
Replace the quantity-3 test with:

```tsx
  it("shows a quantity badge and no unit prices when quantity is greater than 1", () => {
    renderItem(makeItem({ quantity: 3, total: 81, original_total: 90 }))

    expect(screen.getByTestId("product-quantity")).toHaveTextContent("3")
    expect(screen.queryByTestId("product-unit-price")).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("product-unit-original-price")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("product-original-price")).toHaveTextContent(
      "$90.00"
    )
    expect(screen.getByTestId("product-price")).toHaveTextContent("$81.00")
  })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/modules/order/components/item/index.spec.tsx`
Expected: FAIL — quantity-3 case still finds `product-unit-price` present.

- [ ] **Step 3: Badge on the thumbnail, delete the unit-price block**

In `index.tsx`:
1. Remove the `LineItemUnitPrice` import.
2. Change the thumbnail wrapper `<div className="flex w-16">` to `<div className="relative flex w-16">` and after `<Thumbnail ... />` add:

```tsx
          {item.quantity > 1 && (
            <span
              role="img"
              aria-label={`Quantity ${item.quantity}`}
              className="absolute -bottom-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-xs text-paper tabular-nums"
            >
              <span aria-hidden="true" data-testid="product-quantity">
                {item.quantity}
              </span>
            </span>
          )}
```

3. Delete the entire `{item.quantity > 1 && (<span ...><LineItemUnitPrice .../></span>)}` block in the price cell. Keep `LineItemPrice` (still `style="tight"`) and the cell container classes unchanged.

- [ ] **Step 4: Run test to verify it passes**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/modules/order/components/item/index.spec.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/order/components/item/index.tsx apps/storefront/src/modules/order/components/item/index.spec.tsx
git commit -m "feat(storefront): quantity badge instead of unit-price row on order items"
```

### Task 5: Inline original/final pair for tight line-item prices

**Files:**
- Modify: `apps/storefront/src/modules/common/components/line-item-price/index.tsx`
- Create: `apps/storefront/src/modules/common/components/line-item-price/index.spec.tsx`

**Interfaces:**
- Consumes: `LineItemPriceProps` (unchanged): `{ item; style?: "default" | "tight"; currencyCode }`.
- Produces: `tight` renders original (struck) and final prices inline in a `flex items-baseline justify-end` row; `default` DOM/testids/classes unchanged. Affected `tight` consumers: order item, cart preview item, cart dropdown.

- [ ] **Step 1: Write the failing test**

Create `index.spec.tsx` next to the component:

```tsx
import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import LineItemPrice from "./index"

const makeItem = (total: number, originalTotal: number) =>
  ({ total, original_total: originalTotal }) as unknown as HttpTypes.StoreOrderLineItem

describe("LineItemPrice tight", () => {
  it("renders original and final prices inline when discounted", () => {
    render(
      <LineItemPrice item={makeItem(27, 30)} currencyCode="usd" style="tight" />
    )

    expect(screen.getByTestId("product-original-price")).toHaveTextContent("$30.00")
    expect(screen.getByTestId("product-price")).toHaveTextContent("$27.00")
    expect(screen.getByTestId("product-price").parentElement).toHaveClass(
      "flex",
      "items-baseline",
      "justify-end"
    )
  })

  it("renders only the final price when not discounted", () => {
    render(
      <LineItemPrice item={makeItem(30, 30)} currencyCode="usd" style="tight" />
    )

    expect(screen.queryByTestId("product-original-price")).not.toBeInTheDocument()
    expect(screen.getByTestId("product-price")).toHaveTextContent("$30.00")
  })

  it("keeps labeled stacked layout in default style", () => {
    render(<LineItemPrice item={makeItem(27, 30)} currencyCode="usd" />)

    expect(screen.getByTestId("product-original-price")).toHaveTextContent("$30.00")
    expect(screen.getByText(/-10%/)).toBeInTheDocument()
    expect(screen.getByTestId("product-price")).toHaveTextContent("$27.00")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/modules/common/components/line-item-price/index.spec.tsx`
Expected: FAIL — tight parent lacks `flex items-baseline justify-end` (currently stacked block).

- [ ] **Step 3: Add the inline tight branch, leave default DOM unchanged**

In `index.tsx`, after `hasReducedPrice` is computed and before the existing return, add:

```tsx
  if (style === "tight") {
    return (
      <div className="flex items-baseline justify-end gap-x-2 text-ui-fg-subtle">
        {hasReducedPrice && (
          <span
            className="line-through text-ui-fg-muted"
            data-testid="product-original-price"
          >
            {convertToLocale({ amount: originalPrice, currency_code: currencyCode })}
          </span>
        )}
        <span
          className={clx("text-base-regular", {
            "text-ui-fg-interactive": hasReducedPrice,
          })}
          data-testid="product-price"
        >
          {convertToLocale({ amount: currentPrice, currency_code: currencyCode })}
        </span>
      </div>
    )
  }
```

Below the branch, only `style="default"` reaches the existing JSX: simplify its `style === "default" &&` guards to unconditional (label and percentage always render there), keeping every class/testid identical to today.

- [ ] **Step 4: Run test to verify it passes**

Run: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/modules/common/components/line-item-price/index.spec.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/common/components/line-item-price/index.tsx apps/storefront/src/modules/common/components/line-item-price/index.spec.tsx
git commit -m "feat(storefront): inline strikethrough pair for tight line-item prices"
```

### Task 6: Follow-up verification

**Files:** none modified (verification only).

- [ ] **Step 1:** Run all three LEON-522 specs (order item, cart totals, line-item-price) — expected PASS.
- [ ] **Step 2:** Run full storefront suite `pnpm --filter @dtc/storefront run test` and `pnpm --filter @dtc/storefront run typecheck` — expected PASS. Any failure in unrelated suites must be reported by name, checked against a clean tree if needed, and not silently fixed.
- [ ] **Step 3:** `git status --short` — expected clean (no temp preview page; delete wholesale-generated `AGENTS.md`/`CLAUDE.md` and restore `next-env.d.ts` if the dev server regenerated them, and note it). Visual screenshot verification is performed by the orchestrator after implementation.

### Task 16: Preview rows get the shared stepper and non-overflowing prices

**Files:**
- Modify: `apps/storefront/src/modules/cart/components/item/index.tsx` (preview mode: grid row with thumbnail/title/price + stepper/remove instead of the table-cell row)
- Test: `apps/storefront/src/modules/cart/components/item/index.spec.tsx`, `apps/storefront/src/modules/layout/components/cart-dropdown/index.spec.tsx` (preview one-time shows stepper; price cell nowrap; subscription fixed-1 remains)

**Interfaces:**
- Preview row is a `grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 border-b border-mist py-4` (same proportions as full row, compact thumbnail). Details cell keeps title/variant/subscription label and hosts the stepper (one-time) or fixed-1 (subscription) plus the existing delete button. Price cell `text-sm tabular-nums whitespace-nowrap shrink-0` so the strikethrough pair never wraps or overflows the panel. Thumbnail link loses the preview `w-16` forcing (thumbnail size still square).

- [ ] **Step 1: Failing tests.** Preview one-time row shows QuantityStepper buttons (decrease/increase for item), no select, price cell has `whitespace-nowrap`; subscription preview keeps fixed-1 with no buttons. Run red (cart item + drawer specs).
- [ ] **Step 2: Implement** the preview grid layout reusing the same stepper + delete + error pieces as the full row (extract a shared details+controls fragment if it reduces duplication, keeping testids). Run green (affected specs + full storefront suite + typecheck).
- [ ] **Step 3: Commit**

```bash
git add apps/storefront/src/modules/cart/components/item/index.tsx apps/storefront/src/modules/cart/components/item/index.spec.tsx apps/storefront/src/modules/layout/components/cart-dropdown/index.spec.tsx
git commit -m "fix(storefront): preview rows use shared stepper with non-overflowing prices"
```
