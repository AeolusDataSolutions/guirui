import assert from "node:assert/strict"
import { test } from "node:test"

import { shippedParcels } from "../order-tracking.ts"

const SHIPPED = "2026-12-19T07:54:44.000Z"

test("lists shipped parcels with their tracking", () => {
  assert.deepEqual(
    shippedParcels([
      {
        id: "ful_1",
        shipped_at: SHIPPED,
        labels: [
          { tracking_number: " GFUS1 ", tracking_url: "https://chitchats.com/tracking/ABC" },
        ],
      },
    ]),
    [
      {
        id: "ful_1",
        shippedAt: SHIPPED,
        deliveredAt: null,
        tracking: [{ number: "GFUS1", url: "https://chitchats.com/tracking/ABC" }],
      },
    ]
  )
})

test("leaves out unshipped and canceled parcels", () => {
  assert.deepEqual(
    shippedParcels([
      { id: "a" },
      { id: "b", shipped_at: SHIPPED, canceled_at: SHIPPED },
      null,
    ]),
    []
  )
  assert.deepEqual(shippedParcels(undefined), [])
})

test("drops placeholder and unsafe links, and empty labels", () => {
  const [parcel] = shippedParcels([
    {
      id: "a",
      shipped_at: SHIPPED,
      labels: [
        { tracking_number: "1", tracking_url: "#" },
        { tracking_number: "2", tracking_url: "javascript:alert(1)" },
        { tracking_number: "", tracking_url: "" },
        null,
      ],
    },
  ])
  assert.deepEqual(parcel.tracking, [
    { number: "1", url: null },
    { number: "2", url: null },
  ])
})
