import {
  RETURN_REASONS,
  RETURN_SHIPPING_OPTION_NAME,
  RETURN_SHIPPING_TYPE,
  findNorthAmericaZoneId,
  findReturnShippingOption,
  missingReturnReasons,
} from "../returns-setup"

const ZONE_A = "serzo_a"
const ZONE_B = "serzo_b"

describe("RETURN_REASONS", () => {
  it("defines the five customer-facing reasons in order", () => {
    expect(RETURN_REASONS.map((r) => r.value)).toEqual([
      "damaged",
      "wrong_item",
      "lost",
      "unopened",
      "other",
    ])
  })

  it("gives every reason a label and a description", () => {
    for (const reason of RETURN_REASONS) {
      expect(reason.label.trim()).not.toBe("")
      expect(reason.description.trim()).not.toBe("")
    }
  })
})

describe("RETURN_SHIPPING_TYPE", () => {
  it("uses the return-mail code and the agreed label", () => {
    expect(RETURN_SHIPPING_TYPE).toEqual({
      label: "Return by mail",
      description: "You arrange and pay return postage.",
      code: "return-mail",
    })
  })
})

describe("missingReturnReasons", () => {
  it("returns every reason when none exist", () => {
    expect(missingReturnReasons([])).toEqual(RETURN_REASONS)
  })

  it("returns no reasons when all exist", () => {
    const all = RETURN_REASONS.map((r) => r.value)
    expect(missingReturnReasons(all)).toEqual([])
  })

  it("returns only the reasons that are absent", () => {
    const missing = missingReturnReasons(["damaged", "other"])
    expect(missing.map((r) => r.value)).toEqual([
      "wrong_item",
      "lost",
      "unopened",
    ])
  })

  it("matches values exactly, so a differently cased value does not count", () => {
    const missing = missingReturnReasons(["Damaged", "WRONG_ITEM"])
    expect(missing.map((r) => r.value)).toEqual(
      RETURN_REASONS.map((r) => r.value),
    )
  })

  it("ignores existing values that are not part of the set", () => {
    const missing = missingReturnReasons(["custom_reason"])
    expect(missing).toEqual(RETURN_REASONS)
  })

  it("tolerates duplicate existing values", () => {
    const missing = missingReturnReasons(["lost", "lost", "lost"])
    expect(missing.map((r) => r.value)).not.toContain("lost")
    expect(missing).toHaveLength(RETURN_REASONS.length - 1)
  })
})

describe("findReturnShippingOption", () => {
  it("matches an option in the zone by its is_return rule", () => {
    const option = {
      id: "so_rule",
      name: "Something else",
      service_zone_id: ZONE_A,
      rules: [
        { attribute: "enabled_in_store", value: "true" },
        { attribute: "is_return", value: "true" },
      ],
    }
    expect(findReturnShippingOption([option], ZONE_A)).toBe(option)
  })

  it("matches an option in the zone by its name", () => {
    const option = {
      id: "so_name",
      name: RETURN_SHIPPING_OPTION_NAME,
      service_zone_id: ZONE_A,
      rules: [],
    }
    expect(findReturnShippingOption([option], ZONE_A)).toBe(option)
  })

  it("matches by name when rules are null", () => {
    const option = {
      id: "so_null",
      name: RETURN_SHIPPING_OPTION_NAME,
      service_zone_id: ZONE_A,
      rules: null,
    }
    expect(findReturnShippingOption([option], ZONE_A)).toBe(option)
  })

  it("ignores return options that sit in another zone", () => {
    const option = {
      id: "so_other_zone",
      name: RETURN_SHIPPING_OPTION_NAME,
      service_zone_id: ZONE_B,
      rules: [{ attribute: "is_return", value: "true" }],
    }
    expect(findReturnShippingOption([option], ZONE_A)).toBeUndefined()
  })

  it("ignores options whose is_return rule is false", () => {
    const option = {
      id: "so_outbound",
      name: "Standard Ground Shipping",
      service_zone_id: ZONE_A,
      rules: [
        { attribute: "enabled_in_store", value: "true" },
        { attribute: "is_return", value: "false" },
      ],
    }
    expect(findReturnShippingOption([option], ZONE_A)).toBeUndefined()
  })

  it("ignores options that have no service zone", () => {
    const option = {
      id: "so_no_zone",
      name: RETURN_SHIPPING_OPTION_NAME,
      service_zone_id: null,
      rules: [{ attribute: "is_return", value: "true" }],
    }
    expect(findReturnShippingOption([option], ZONE_A)).toBeUndefined()
  })

  it("does not treat an enabled_in_store rule as a return marker", () => {
    const option = {
      id: "so_enabled_only",
      name: "Express Priority Air",
      service_zone_id: ZONE_A,
      rules: [{ attribute: "enabled_in_store", value: "true" }],
    }
    expect(findReturnShippingOption([option], ZONE_A)).toBeUndefined()
  })

  it("returns undefined for an empty list", () => {
    expect(findReturnShippingOption([], ZONE_A)).toBeUndefined()
  })

  it("returns the first matching return option when several exist", () => {
    const first = {
      id: "so_first",
      name: RETURN_SHIPPING_OPTION_NAME,
      service_zone_id: ZONE_A,
      rules: [],
    }
    const second = {
      id: "so_second",
      name: "Return by mail (old)",
      service_zone_id: ZONE_A,
      rules: [{ attribute: "is_return", value: "true" }],
    }
    expect(findReturnShippingOption([first, second], ZONE_A)).toBe(first)
  })
})

describe("findNorthAmericaZoneId", () => {
  it("returns the zone that covers both us and ca", () => {
    const zones = [
      { id: ZONE_B, geo_zones: [{ country_code: "fr" }] },
      {
        id: ZONE_A,
        geo_zones: [{ country_code: "us" }, { country_code: "ca" }],
      },
    ]
    expect(findNorthAmericaZoneId(zones)).toBe(ZONE_A)
  })

  it("does not accept a zone that covers only one of the two countries", () => {
    const zones = [{ id: ZONE_A, geo_zones: [{ country_code: "us" }] }]
    expect(findNorthAmericaZoneId(zones)).toBeUndefined()
  })

  it("skips zones with missing or null geo zones", () => {
    const zones = [
      { id: ZONE_B, geo_zones: null },
      { id: ZONE_A, geo_zones: [null, { country_code: "us" }, { country_code: "ca" }] },
    ]
    expect(findNorthAmericaZoneId(zones)).toBe(ZONE_A)
  })

  it("returns undefined when there are no zones", () => {
    expect(findNorthAmericaZoneId([])).toBeUndefined()
  })
})
