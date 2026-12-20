import {
  profilesMissingOption,
  staffOptionInput,
  customsUpdate,
} from "../chit-chats-setup"

const OURS = "chit-chats_chit-chats"

describe("profilesMissingOption", () => {
  it("lists profiles with no Chit Chats option in the zone", () => {
    expect(
      profilesMissingOption(
        ["sp_1", "sp_2"],
        [
          { provider_id: OURS, shipping_profile_id: "sp_1", service_zone_id: "z" },
          { provider_id: "manual_manual", shipping_profile_id: "sp_2", service_zone_id: "z" },
        ],
        "z",
      ),
    ).toEqual(["sp_2"])
  })

  it("is empty on a second run", () => {
    const options = [
      { provider_id: OURS, shipping_profile_id: "sp_1", service_zone_id: "z" },
      { provider_id: OURS, shipping_profile_id: "sp_2", service_zone_id: "z" },
    ]
    expect(profilesMissingOption(["sp_1", "sp_2"], options, "z")).toEqual([])
  })

  it("counts only the right zone", () => {
    expect(
      profilesMissingOption(["sp_1"], [{ provider_id: OURS, shipping_profile_id: "sp_1", service_zone_id: "other" }], "z"),
    ).toEqual(["sp_1"])
  })
})

describe("staffOptionInput", () => {
  it("is flat, free, and hidden from the store", () => {
    const option = staffOptionInput("z", "sp_1")
    expect(option).toMatchObject({
      name: "Chit Chats (staff)",
      price_type: "flat",
      provider_id: OURS,
      service_zone_id: "z",
      shipping_profile_id: "sp_1",
      type: { code: "chit-chats" },
      data: { id: "chit-chats" },
      rules: [{ attribute: "enabled_in_store", value: "false", operator: "eq" }],
    })
    expect(option.prices.every((price) => price.amount === 0)).toBe(true)
  })
})

describe("customsUpdate", () => {
  it("fills empty HS code and origin on matcha and hojicha", () => {
    expect(customsUpdate({ id: "p", handle: "03-grove-matcha" })).toEqual({
      hs_code: "0902109050",
      origin_country: "cn",
    })
    expect(customsUpdate({ id: "p", handle: "06-ember-hojicha", hs_code: " " })).toEqual({
      hs_code: "0902109050",
      origin_country: "cn",
    })
  })

  it("keeps values already set and skips other products", () => {
    expect(
      customsUpdate({ id: "p", handle: "03-grove-matcha", hs_code: "1", origin_country: "jp" }),
    ).toEqual({})
    expect(customsUpdate({ id: "p", handle: "whisk-and-bowl-set" })).toEqual({})
  })

  it("covers the wholesale 1 kg bags", () => {
    for (const handle of ["mist-matcha-1kg", "ember-hojicha-1kg"]) {
      expect(customsUpdate({ id: "p", handle })).toEqual({
        hs_code: "0902109050",
        origin_country: "cn",
      })
    }
  })
})

describe("customsUpdate for the sample box and the ritual set", () => {
  it("fills the sample box with tea codes and a 5 USD / 7 CAD customs value", () => {
    expect(customsUpdate({ id: "p", handle: "free-sample-box" })).toEqual({
      hs_code: "0902109050",
      origin_country: "cn",
      metadata: { customs_value: { usd: 5, cad: 7 } },
    })
  })

  it("keeps other metadata keys when adding the customs value", () => {
    expect(
      customsUpdate({ id: "p", handle: "free-sample-box", metadata: { kind: "sample" } }).metadata,
    ).toEqual({ kind: "sample", customs_value: { usd: 5, cad: 7 } })
  })

  it("fills the ritual set with the porcelain cup code and no customs value", () => {
    expect(customsUpdate({ id: "p", handle: "ritual-preparation-set" })).toEqual({
      hs_code: "6911105800",
      origin_country: "cn",
    })
  })

  it("never overwrites codes, origin or a customs value already set", () => {
    expect(
      customsUpdate({
        id: "p",
        handle: "free-sample-box",
        hs_code: "1",
        origin_country: "jp",
        metadata: { customs_value: { usd: 9, cad: 12 } },
      }),
    ).toEqual({})
    expect(
      customsUpdate({ id: "p", handle: "ritual-preparation-set", hs_code: "1", origin_country: "jp" }),
    ).toEqual({})
  })

  it("changes nothing on a second run", () => {
    const first = customsUpdate({ id: "p", handle: "free-sample-box" })
    expect(customsUpdate({ id: "p", handle: "free-sample-box", ...first })).toEqual({})
  })
})
