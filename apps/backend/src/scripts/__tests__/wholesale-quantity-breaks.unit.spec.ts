import { WHOLESALE_CATALOG } from "../wholesale-catalog"
import { planQuantityBreaks } from "../wholesale-quantity-breaks"

const variants = new Map(
  WHOLESALE_CATALOG.map(({ variants: [{ sku }] }) => [sku, { id: sku, priceSetId: `ps_${sku}` }]),
)
const listed = WHOLESALE_CATALOG.flatMap(({ variants: [{ sku }], wholesalePrices }) =>
  Object.entries(wholesalePrices).map(([currency_code, amount]) => ({
    id: `${sku}-${currency_code}`,
    price_set_id: `ps_${sku}`,
    currency_code,
    amount,
    min_quantity: null as number | null,
    max_quantity: null as number | null,
  })),
)

describe("planQuantityBreaks", () => {
  it("prices the owner's ladder in both currencies", () => {
    const { create } = planQuantityBreaks(variants, listed)
    const ladder = Object.fromEntries(
      WHOLESALE_CATALOG.map(({ variants: [{ sku }] }) => [
        sku,
        (["usd", "cad"] as const).map((currency) =>
          create
            .filter((price) => price.variant_id === sku && price.currency_code === currency)
            .map(({ amount }) => amount),
        ),
      ]),
    )

    expect(ladder).toEqual({
      "GR-M01-1KG": [[109, 104], [152, 144]],
      "GR-M02-1KG": [[142, 134], [200, 189]],
      "GR-M03-1KG": [[185, 176], [261, 248]],
      "GR-M04-1KG": [[227, 215], [318, 302]],
      "GR-M05-1KG": [[284, 269], [399, 378]],
      "GR-E07-1KG": [[109, 104], [152, 144]],
    })
  })

  it("covers every quantity exactly once, with no upper limit", () => {
    const { create, update, skipped } = planQuantityBreaks(variants, listed)
    const mist = [...update, ...create].filter(
      (price) => price.variant_id === "GR-M01-1KG" && price.currency_code === "usd",
    )

    expect(mist).toEqual([
      expect.objectContaining({ id: "GR-M01-1KG-usd", amount: 115, min_quantity: 1, max_quantity: 4 }),
      expect.objectContaining({ amount: 109, min_quantity: 5, max_quantity: 9 }),
      expect.objectContaining({ amount: 104, min_quantity: 10 }),
    ])
    expect(mist[2]).not.toHaveProperty("max_quantity")
    expect(skipped).toEqual([])
  })

  it("leaves a price alone once someone has changed it or added quantity prices", () => {
    const edited = listed.map((price) =>
      price.id === "GR-M01-1KG-usd" ? { ...price, amount: 120 } : price,
    )
    const withBreaks = [
      ...edited,
      {
        id: "manual", price_set_id: "ps_GR-M02-1KG", currency_code: "cad",
        amount: 190, min_quantity: 20, max_quantity: null,
      },
    ]
    const { create, update, skipped } = planQuantityBreaks(variants, withBreaks)

    expect(skipped).toEqual(["GR-M01-1KG usd", "GR-M02-1KG cad"])
    expect(create).toHaveLength(20)
    expect(update).toHaveLength(10)
  })

  it("plans nothing on a second run", () => {
    const { create, update } = planQuantityBreaks(variants, listed)
    const after = [...update, ...create].map((price, index) => ({
      id: `price-${index}`,
      price_set_id: `ps_${price.variant_id}`,
      max_quantity: null as number | null,
      ...price,
    }))

    expect(planQuantityBreaks(variants, after)).toMatchObject({ create: [], update: [] })
  })

  it("plans nothing when the wholesale products don't exist", () => {
    expect(planQuantityBreaks(new Map(), [])).toMatchObject({ create: [], update: [] })
  })
})
