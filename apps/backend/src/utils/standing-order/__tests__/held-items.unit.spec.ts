import { heldItems } from "../held-items"

const TODAY = "2027-01-01"
const UNTIL = "2027-06-01"
/** Today's price: 30 from 10 units, 40 below. */
const priceOf = (_variantId: string, quantity: number) => (quantity >= 10 ? 30 : 40)
const saved = [{ variant_id: "v1", quantity: 10, held_amount: "28", held_until: UNTIL }]

describe("heldItems", () => {
  it("keeps the held price when a quantity rises or stays", () => {
    expect(heldItems({ saved, next: [{ variant_id: "v1", quantity: 12 }], priceOf, today: TODAY })).toEqual([
      { variant_id: "v1", quantity: 12, held_amount: 28, held_until: UNTIL },
    ])
    expect(heldItems({ saved, next: [{ variant_id: "v1", quantity: 10 }], priceOf, today: TODAY })).toEqual([
      { variant_id: "v1", quantity: 10, held_amount: 28, held_until: UNTIL },
    ])
  })

  it("holds today's price for a lower quantity, until the same date", () => {
    expect(heldItems({ saved, next: [{ variant_id: "v1", quantity: 9 }], priceOf, today: TODAY })).toEqual([
      { variant_id: "v1", quantity: 9, held_amount: 40, held_until: UNTIL },
    ])
  })

  it("holds a new variant at today's price until the order's hold ends", () => {
    expect(
      heldItems({
        saved,
        next: [
          { variant_id: "v1", quantity: 10 },
          { variant_id: "v2", quantity: 3 },
        ],
        priceOf,
        today: TODAY,
      }),
    ).toEqual([
      { variant_id: "v1", quantity: 10, held_amount: 28, held_until: UNTIL },
      { variant_id: "v2", quantity: 3, held_amount: 40, held_until: UNTIL },
    ])
  })

  it("holds nothing new once the hold has ended", () => {
    const ended = [{ variant_id: "v1", quantity: 10, held_amount: 28, held_until: "2026-12-31" }]
    expect(heldItems({ saved: ended, next: [{ variant_id: "v2", quantity: 3 }], priceOf, today: TODAY })).toEqual([
      { variant_id: "v2", quantity: 3, held_amount: null, held_until: null },
    ])
  })

  it("leaves an item that was never held unheld", () => {
    const plain = [{ variant_id: "v1", quantity: 10, held_amount: null, held_until: null }]
    expect(heldItems({ saved: plain, next: [{ variant_id: "v1", quantity: 2 }], priceOf, today: TODAY })).toEqual([
      { variant_id: "v1", quantity: 2, held_amount: null, held_until: null },
    ])
    expect(heldItems({ saved: plain, next: [{ variant_id: "v2", quantity: 2 }], priceOf, today: TODAY })).toEqual([
      { variant_id: "v2", quantity: 2, held_amount: null, held_until: null },
    ])
  })

  it("drops removed variants", () => {
    expect(heldItems({ saved, next: [{ variant_id: "v2", quantity: 1 }], priceOf, today: TODAY })).toEqual([
      { variant_id: "v2", quantity: 1, held_amount: 40, held_until: UNTIL },
    ])
  })
})
