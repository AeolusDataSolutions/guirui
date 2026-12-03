import { codesAfterAction, lacksNoAmbassadorRule } from "../ambassador"

const cart = {
  items: [{ adjustments: [{ code: "AMB15" }, { code: "TEN" }, { code: null }] }, { adjustments: [] }],
  shipping_methods: [{ adjustments: [{ code: "TEN" }] }],
}

describe("codesAfterAction", () => {
  it("keeps the codes already on the cart when adding nothing", () => {
    expect(codesAfterAction({ cart, action: "add", promoCodes: [] }).sort()).toEqual(["AMB15", "TEN"])
  })

  it("adds incoming codes, defaulting to add", () => {
    expect(codesAfterAction({ cart: {}, promoCodes: ["AMB15"] })).toEqual(["AMB15"])
    expect(codesAfterAction({ cart, action: "add", promoCodes: ["NEW"] }).sort()).toEqual(["AMB15", "NEW", "TEN"])
  })

  it("removes only the named codes", () => {
    expect(codesAfterAction({ cart, action: "remove", promoCodes: ["AMB15"] })).toEqual(["TEN"])
  })

  it("replaces every code with the incoming ones", () => {
    expect(codesAfterAction({ cart, action: "replace", promoCodes: ["NEW"] })).toEqual(["NEW"])
    expect(codesAfterAction({ cart, action: "replace", promoCodes: [] })).toEqual([])
  })

  it("handles carts without items or adjustments", () => {
    expect(codesAfterAction({ cart: { items: null, shipping_methods: undefined } })).toEqual([])
  })
})

describe("lacksNoAmbassadorRule", () => {
  it("is true without rules or without the ambassador rule", () => {
    expect(lacksNoAmbassadorRule(undefined)).toBe(true)
    expect(lacksNoAmbassadorRule([{ attribute: "currency_code" }])).toBe(true)
  })

  it("is false once the rule exists", () => {
    expect(lacksNoAmbassadorRule([{ attribute: "ambassador_code" }])).toBe(false)
  })
})
