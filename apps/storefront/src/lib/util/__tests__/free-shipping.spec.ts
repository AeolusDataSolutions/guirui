import { expect, it } from "vitest"

import { freeShippingBasis, freeShippingProgress } from "../free-shipping"

const cart = (
  item_total: number | string,
  item_tax_total: number | string | null | undefined,
  currency_code = "usd"
) => ({ item_total, item_tax_total, currency_code })

it("basis excludes tax from the after-discount item total", () => {
  expect(freeShippingBasis(cart(64.8, 4.8))).toBe(60)
})

it("basis treats a missing tax total as zero", () => {
  expect(freeShippingBasis(cart(38, undefined))).toBe(38)
  expect(freeShippingBasis(cart(38, null))).toBe(38)
})

it("basis accepts numeric strings", () => {
  expect(freeShippingBasis(cart("62", "4"))).toBe(58)
})

it("basis is rounded to cents and never negative or non-finite", () => {
  expect(freeShippingBasis(cart(0.1 + 0.2, 0))).toBe(0.3)
  expect(freeShippingBasis(cart(2, 5))).toBe(0)
  expect(freeShippingBasis(cart("abc", 0))).toBe(0)
  expect(freeShippingBasis(cart(undefined as unknown as number, 0))).toBe(0)
})

it("progress reached exactly at the threshold despite float drift", () => {
  const p = freeShippingProgress(cart(64.8, 4.8))!
  expect(p.reached).toBe(true)
  expect(p.remaining).toBe(0)
  expect(p.percentage).toBe(100)
})

it("progress below the threshold", () => {
  const p = freeShippingProgress(cart(38, 0))!
  expect(p.threshold).toBe(60)
  expect(p.reached).toBe(false)
  expect(p.remaining).toBe(22)
  expect(Math.round(p.percentage)).toBe(63)
})

it("tax is not counted toward the threshold", () => {
  const p = freeShippingProgress(cart(62, 4))!
  expect(p.basis).toBe(58)
  expect(p.remaining).toBe(2)
  expect(p.reached).toBe(false)
})

it("percentage is capped at 100", () => {
  expect(freeShippingProgress(cart(500, 0))!.percentage).toBe(100)
})

it("uses the cad threshold", () => {
  const p = freeShippingProgress(cart(70, 0, "cad"))!
  expect(p.threshold).toBe(80)
  expect(p.remaining).toBe(10)
})

it("unknown currency has no progress", () => {
  expect(freeShippingProgress(cart(70, 0, "eur"))).toBe(null)
})
