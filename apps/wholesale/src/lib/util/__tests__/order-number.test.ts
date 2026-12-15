import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import test from "node:test"
import { formatOrderNumber, readOrderCode } from "../order-number.ts"

test("shows the public order code instead of the sequential display id", () => {
  assert.equal(
    formatOrderNumber({ order_code: { code: "GR-7K3M9Q" }, display_id: 14 }),
    "GR-7K3M9Q"
  )
})

test("trims the code and accepts a bare string code", () => {
  assert.equal(formatOrderNumber({ order_code: { code: "  GR-7K3M9Q " } }), "GR-7K3M9Q")
  assert.equal(formatOrderNumber({ order_code: " GR-7K3M9Q ", display_id: 3 }), "GR-7K3M9Q")
})

test("falls back to the display id only when there is no code", () => {
  assert.equal(formatOrderNumber({ order_code: null, display_id: 14 }), "#14")
  assert.equal(formatOrderNumber({ order_code: { code: "" }, display_id: 14 }), "#14")
  assert.equal(formatOrderNumber({ order_code: { code: "   " }, display_id: "9" }), "#9")
})

test("is empty when neither a code nor a display id is known", () => {
  assert.equal(formatOrderNumber({}), "")
  assert.equal(formatOrderNumber({ order_code: null, display_id: null }), "")
  assert.equal(formatOrderNumber({ display_id: "" }), "")
})

test("reads the bare order code", () => {
  assert.equal(readOrderCode({ order_code: { code: " GR-7K3M9Q " } }), "GR-7K3M9Q")
  assert.equal(readOrderCode({ order_code: "GR-7K3M9Q" }), "GR-7K3M9Q")
  assert.equal(readOrderCode({ order_code: null, display_id: 14 }), null)
  assert.equal(readOrderCode({ order_code: { code: " " } }), null)
})

test("wholesale order reads request the public order code", () => {
  const source = readFileSync(join(import.meta.dirname, "../../data/orders.ts"), "utf8")
  assert.equal(source.split("+order_code.code").length - 1, 2)
})
