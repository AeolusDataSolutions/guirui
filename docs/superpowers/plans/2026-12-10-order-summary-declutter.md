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
