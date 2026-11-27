import { planWholesaleSetup } from "../wholesale-setup"

describe("planWholesaleSetup", () => {
  it("plans everything on a database with no wholesale records", () => {
    expect(planWholesaleSetup({ channel: null, group: null })).toEqual({
      createChannel: true,
      createKey: true,
      linkStockLocation: true,
      createGroup: true,
      createPriceList: true,
    })
  })

  it("plans nothing when everything exists", () => {
    expect(
      planWholesaleSetup({
        channel: { id: "sc_1", hasPublishableKey: true, hasStockLocation: true },
        group: { id: "cusgroup_1", hasPriceList: true },
      }),
    ).toEqual({
      createChannel: false,
      createKey: false,
      linkStockLocation: false,
      createGroup: false,
      createPriceList: false,
    })
  })

  it("fills only the missing pieces", () => {
    expect(
      planWholesaleSetup({
        channel: { id: "sc_1", hasPublishableKey: false, hasStockLocation: true },
        group: { id: "cusgroup_1", hasPriceList: false },
      }),
    ).toMatchObject({
      createChannel: false,
      createKey: true,
      linkStockLocation: false,
      createGroup: false,
      createPriceList: true,
    })
  })

  it("creates the price list whenever the group is created", () => {
    expect(planWholesaleSetup({ channel: null, group: null }).createPriceList).toBe(
      true,
    )
  })
})
