import { planFreeShipping } from "../wholesale-free-shipping"

const price = (currency_code: string, amount: number, attribute?: string, value = "x") => ({
  currency_code,
  amount,
  price_rules: attribute ? [{ attribute, value }] : [],
})
const standard = {
  id: "so_standard",
  price_set: {
    id: "ps_standard",
    prices: [
      price("usd", 5),
      price("cad", 7),
      price("usd", 0, "item_total", "60"),
      price("cad", 0, "item_total", "80"),
    ],
  },
}

describe("planFreeShipping", () => {
  it("makes standard shipping free in each currency for the channel", () => {
    expect(planFreeShipping([standard], "sc_wholesale")).toEqual([
      {
        priceSetId: "ps_standard",
        prices: [
          { currency_code: "usd", amount: 0, rules: { sales_channel_id: "sc_wholesale" } },
          { currency_code: "cad", amount: 0, rules: { sales_channel_id: "sc_wholesale" } },
        ],
      },
    ])
  })

  it("leaves express, return and unpriced options alone", () => {
    const express = { id: "so_express", price_set: { id: "ps", prices: [price("usd", 15)] } }
    const returns = { id: "so_return", price_set: { id: "ps2", prices: [price("usd", 0)] } }
    expect(planFreeShipping([express, returns, { id: "so", price_set: null }], "sc")).toEqual([])
  })

  it("adds only what is missing on a second run", () => {
    const done = (currencies: string[]) => ({
      ...standard,
      price_set: {
        ...standard.price_set,
        prices: [
          ...standard.price_set.prices,
          ...currencies.map((currency) => price(currency, 0, "sales_channel_id", "sc_wholesale")),
        ],
      },
    })
    expect(planFreeShipping([done(["usd", "cad"])], "sc_wholesale")).toEqual([])
    expect(planFreeShipping([done(["usd"])], "sc_wholesale")[0].prices).toEqual([
      { currency_code: "cad", amount: 0, rules: { sales_channel_id: "sc_wholesale" } },
    ])
  })
})
