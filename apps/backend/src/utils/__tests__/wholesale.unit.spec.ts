import {
  BUSINESS_TYPES,
  COMPANY_STATUSES,
  currencyForCountry,
  filterRetailOrders,
  isWholesaleChannel,
  isWholesaleOrder,
} from "../wholesale"

describe("wholesale helpers", () => {
  it("lists the statuses and business types in spec order", () => {
    expect(COMPANY_STATUSES).toEqual([
      "pending",
      "approved",
      "rejected",
      "suspended",
    ])
    expect(BUSINESS_TYPES).toEqual(["cafe", "shop", "other"])
  })

  it("locks currency to country", () => {
    expect(currencyForCountry("US")).toBe("usd")
    expect(currencyForCountry("ca")).toBe("cad")
    expect(() => currencyForCountry("fr")).toThrow()
    expect(() => currencyForCountry("")).toThrow()
    expect(() => currencyForCountry(undefined as never)).toThrow()
  })

  it("identifies the wholesale channel by metadata handle, never by name", () => {
    expect(isWholesaleChannel({ metadata: { handle: "wholesale" } })).toBe(true)
    expect(
      isWholesaleChannel({
        metadata: { handle: "default" },
        name: "Wholesale",
      } as never),
    ).toBe(false)
    expect(isWholesaleChannel(null)).toBe(false)
    expect(
      isWholesaleOrder({ sales_channel: { metadata: { handle: "wholesale" } } }),
    ).toBe(true)
    expect(isWholesaleOrder({})).toBe(false)
  })
})

describe("filterRetailOrders", () => {
  it("drops wholesale orders and keeps retail and channel-less ones", () => {
    const retail = { id: "o2", sales_channel: { metadata: { handle: "default" } } }
    const wholesale = { id: "o1", sales_channel: { metadata: { handle: "wholesale" } } }
    const bare = { id: "o3", sales_channel: undefined }
    expect(filterRetailOrders([wholesale, retail, bare])).toEqual([retail, bare])
  })
})
