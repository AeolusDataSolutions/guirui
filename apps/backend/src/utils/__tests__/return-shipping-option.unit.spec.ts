import { pickReturnShippingOption, type ShippingOptionWithRules } from "../return-shipping-option"

const option = (
  id: string,
  rules: ShippingOptionWithRules["rules"],
  name = `Option ${id}`
): ShippingOptionWithRules => ({ id, name, rules })

describe("pickReturnShippingOption", () => {
  it("returns the option whose rules mark it as a return option", () => {
    const picked = pickReturnShippingOption([
      option("so_outbound", [{ attribute: "is_return", value: "false", operator: "eq" }]),
      option(
        "so_return",
        [{ attribute: "is_return", value: "true", operator: "eq" }],
        "Return by mail (you arrange postage)"
      ),
    ])
    expect(picked).toEqual({
      id: "so_return",
      name: "Return by mail (you arrange postage)",
    })
  })

  it("returns null when no option is a return option", () => {
    expect(
      pickReturnShippingOption([
        option("so_outbound", [{ attribute: "is_return", value: "false", operator: "eq" }]),
        option("so_plain", []),
      ])
    ).toBeNull()
  })

  it("returns null for an empty list", () => {
    expect(pickReturnShippingOption([])).toBeNull()
  })

  it("ignores an is_return rule with a different operator", () => {
    expect(
      pickReturnShippingOption([
        option("so_odd", [{ attribute: "is_return", value: "true", operator: "ne" }]),
      ])
    ).toBeNull()
  })

  it("ignores rules on other attributes that happen to hold the value true", () => {
    expect(
      pickReturnShippingOption([
        option("so_other", [{ attribute: "enabled_in_store", value: "true", operator: "eq" }]),
      ])
    ).toBeNull()
  })

  it("picks the first matching option when several are marked", () => {
    const picked = pickReturnShippingOption([
      option("so_first", [{ attribute: "is_return", value: "true", operator: "eq" }]),
      option("so_second", [{ attribute: "is_return", value: "true", operator: "eq" }]),
    ])
    expect(picked?.id).toBe("so_first")
  })

  it("tolerates options without a rules array", () => {
    expect(
      pickReturnShippingOption([{ id: "so_bare", name: "Bare", rules: undefined }])
    ).toBeNull()
  })
})
