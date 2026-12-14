import {
  blockingSubscriptions,
  planStickRetirement,
  type ProductWithSticks,
} from "../retire-sticks"

const tea = (overrides: Partial<ProductWithSticks> = {}): ProductWithSticks => ({
  id: "prod_cm",
  handle: "ceremonial-matcha",
  metadata: {
    kind: "matcha",
    contents: [
      "Refillable Tin + 30g Refill: steel tin",
      "12 Sticks: 12 single-serve sticks with 2 g of tea powder each",
    ],
  },
  options: [{
    id: "opt_format",
    title: "Format",
    values: [
      { id: "val_tin", value: "Refillable Tin + 30g Refill" },
      { id: "val_sticks", value: "12 Sticks" },
      { id: "val_refill", value: "30g Refill" },
    ],
  }],
  variants: [
    { id: "var_tin", sku: "GR-CM-T30" },
    { id: "var_sticks", sku: "GR-CM-S12" },
    { id: "var_refill", sku: "GR-CM-R30" },
  ],
  images: [
    { id: "img_tin", url: "https://x.test/images/products/guirui-tin-and-refill-cutout.webp", rank: 0 },
    { id: "img_sticks", url: "https://x.test/images/products/guirui-sticks-cutout.webp", rank: 1 },
  ],
  ...overrides,
})

describe("planStickRetirement", () => {
  it("removes the sticks variant, option value, image and contents line", () => {
    expect(planStickRetirement([tea()])).toEqual([{
      productId: "prod_cm",
      handle: "ceremonial-matcha",
      variantIds: ["var_sticks"],
      optionId: "opt_format",
      optionValueIds: ["val_sticks"],
      keepImages: [{
        id: "img_tin",
        url: "https://x.test/images/products/guirui-tin-and-refill-cutout.webp",
        rank: 0,
      }],
      contents: ["Refillable Tin + 30g Refill: steel tin"],
    }])
  })

  it("plans nothing once the sticks are gone", () => {
    const retired = tea({
      metadata: { contents: ["Refillable Tin + 30g Refill: steel tin"] },
      options: [{ id: "opt_format", title: "Format", values: [{ id: "val_tin", value: "Refillable Tin + 30g Refill" }] }],
      variants: [{ id: "var_tin", sku: "GR-CM-T30" }],
      images: [{ id: "img_tin", url: "https://x.test/images/products/guirui-tin-and-refill-cutout.webp" }],
    })
    expect(planStickRetirement([retired])).toEqual([])
  })

  it("finishes a half-done run, such as variants deleted but metadata not rewritten", () => {
    const [plan] = planStickRetirement([tea({ variants: [{ id: "var_tin", sku: "GR-CM-T30" }] })])
    expect(plan.variantIds).toEqual([])
    expect(plan.optionValueIds).toEqual(["val_sticks"])
    expect(plan.contents).toHaveLength(1)
  })

  it("leaves other products' variants alone", () => {
    const [plan] = planStickRetirement([tea({ variants: [{ id: "var_x", sku: "GR-SET-RP" }] })])
    expect(plan.variantIds).toEqual([])
  })
})

describe("blockingSubscriptions", () => {
  const subscriptions = [
    { id: "sub_active", status: "active", variant_id: "var_sticks" },
    { id: "sub_paused", status: "paused", variant_id: "var_sticks" },
    { id: "sub_past_due", status: "past_due", variant_id: "var_sticks" },
    { id: "sub_cancelled", status: "cancelled", variant_id: "var_sticks" },
    { id: "sub_refill", status: "active", variant_id: "var_refill" },
  ]

  it("blocks on every subscription on a sticks variant that is not cancelled", () => {
    expect(blockingSubscriptions(subscriptions, ["var_sticks"]).map(({ id }) => id))
      .toEqual(["sub_active", "sub_paused", "sub_past_due"])
  })

  it("does not block when only cancelled subscriptions remain", () => {
    expect(blockingSubscriptions([subscriptions[3]], ["var_sticks"])).toEqual([])
  })
})
