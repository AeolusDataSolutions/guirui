import {
  findCrossChannelVariantIds,
  isCartAccessibleForChannels,
} from "../cart-channel-guard"

describe("isCartAccessibleForChannels", () => {
  it("allows when the cart channel is in the caller's allowed channels", () => {
    expect(isCartAccessibleForChannels("sc_wholesale", ["sc_wholesale"])).toBe(true)
  })

  it("rejects when the cart channel belongs to another store", () => {
    expect(isCartAccessibleForChannels("sc_retail", ["sc_wholesale"])).toBe(false)
    expect(isCartAccessibleForChannels("sc_wholesale", ["sc_retail"])).toBe(false)
  })

  it("permits when cartSalesChannelId or allowedChannelIds is missing", () => {
    expect(isCartAccessibleForChannels(null, ["sc_wholesale"])).toBe(true)
    expect(isCartAccessibleForChannels("sc_retail", [])).toBe(true)
  })
})

describe("findCrossChannelVariantIds", () => {
  const retailVariant = {
    id: "var_retail",
    product: { sales_channels: [{ id: "sc_retail" }] },
  }
  const wholesaleVariant = {
    id: "var_wholesale",
    product: { sales_channels: [{ id: "sc_wholesale" }] },
  }
  const sharedVariant = {
    id: "var_shared",
    product: { sales_channels: [{ id: "sc_retail" }, { id: "sc_wholesale" }] },
  }
  const unlinkedVariant = {
    id: "var_unlinked",
    product: { sales_channels: [] },
  }

  it("allows same-channel and shared-channel variants", () => {
    expect(
      findCrossChannelVariantIds({
        cartSalesChannelId: "sc_wholesale",
        isWholesaleCart: true,
        variants: [wholesaleVariant, sharedVariant],
      }),
    ).toEqual([])
  })

  it("flags cross-channel variants in both directions", () => {
    expect(
      findCrossChannelVariantIds({
        cartSalesChannelId: "sc_wholesale",
        isWholesaleCart: true,
        variants: [wholesaleVariant, retailVariant],
      }),
    ).toEqual(["var_retail"])

    expect(
      findCrossChannelVariantIds({
        cartSalesChannelId: "sc_retail",
        isWholesaleCart: false,
        variants: [retailVariant, wholesaleVariant],
      }),
    ).toEqual(["var_wholesale"])
  })

  it("flags unlinked variants on wholesale carts while leaving unlinked retail test carts alone", () => {
    expect(
      findCrossChannelVariantIds({
        cartSalesChannelId: "sc_wholesale",
        isWholesaleCart: true,
        variants: [unlinkedVariant],
      }),
    ).toEqual(["var_unlinked"])

    expect(
      findCrossChannelVariantIds({
        cartSalesChannelId: "sc_retail",
        isWholesaleCart: false,
        variants: [unlinkedVariant],
      }),
    ).toEqual([])
  })

  it("returns empty when the cart has no sales channel", () => {
    expect(
      findCrossChannelVariantIds({
        cartSalesChannelId: null,
        isWholesaleCart: false,
        variants: [retailVariant, wholesaleVariant],
      }),
    ).toEqual([])
  })
})
