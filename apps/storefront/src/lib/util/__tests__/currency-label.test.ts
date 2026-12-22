import assert from "node:assert/strict"
import { test } from "node:test"
import {
  currencyLabel,
  currencySwitchNotice,
} from "../currency-label.ts"

test("USD and CAD carry US$ and CA$ labels, case-insensitively", () => {
  assert.equal(currencyLabel("usd"), "US$")
  assert.equal(currencyLabel("USD"), "US$")
  assert.equal(currencyLabel("cad"), "CA$")
})

test("other currencies and empty values get no label", () => {
  assert.equal(currencyLabel("eur"), null)
  assert.equal(currencyLabel(""), null)
  assert.equal(currencyLabel(undefined), null)
})

test("switching from US$ to CA$ says so, with both labels", () => {
  assert.equal(
    currencySwitchNotice("usd", "cad"),
    "This page is for Canada, so your cart is now in CA$. It was in US$. Prices below are in CA$."
  )
})

test("switching from CA$ to US$ names the United States", () => {
  assert.equal(
    currencySwitchNotice("cad", "usd"),
    "This page is for the United States, so your cart is now in US$. It was in CA$. Prices below are in US$."
  )
})

test("no notice when the currency did not change or a label is missing", () => {
  assert.equal(currencySwitchNotice("usd", "usd"), null)
  assert.equal(currencySwitchNotice(null, "cad"), null)
  assert.equal(currencySwitchNotice("usd", "eur"), null)
})
