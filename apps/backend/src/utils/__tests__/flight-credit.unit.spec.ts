import { FLIGHT } from "../../scripts/guirui-catalog"
import { flightCreditCode, flightItems } from "../flight-credit"

describe("flightCreditCode", () => {
  it("pins the code for a known order id to the value the subscriber has always produced", () => {
    // Computed with the original derivation in subscribers/flight-credit.ts:
    // FLIGHT-${sha256(orderId).hex.slice(0, 8).toUpperCase()}
    expect(flightCreditCode("order_01JTESTFLIGHT0001")).toBe("FLIGHT-021314B5")
  })

  it("is deterministic for the same order id", () => {
    expect(flightCreditCode("order_abc")).toBe(flightCreditCode("order_abc"))
  })

  it("differs between order ids", () => {
    expect(flightCreditCode("order_abc")).not.toBe(flightCreditCode("order_abd"))
  })

  it("always matches FLIGHT- followed by 8 upper case hex characters", () => {
    expect(flightCreditCode("order_xyz")).toMatch(/^FLIGHT-[0-9A-F]{8}$/)
  })
})

describe("flightItems", () => {
  const flight = { id: "item_flight", variant_sku: FLIGHT.sku }
  const tin = { id: "item_tin", variant_sku: "GR-TIN-100G" }
  const noSku = { id: "item_custom", variant_sku: null }

  it("keeps only the line items whose SKU is the flight SKU", () => {
    expect(flightItems([tin, flight, noSku])).toEqual([flight])
  })

  it("returns an empty array when no item is a flight", () => {
    expect(flightItems([tin, noSku])).toEqual([])
  })

  it("returns an empty array for an empty order", () => {
    expect(flightItems([])).toEqual([])
  })

  it("skips null and undefined entries instead of throwing", () => {
    expect(flightItems([null, undefined, flight])).toEqual([flight])
  })

  it("treats a flight SKU that differs only by case as not a flight", () => {
    const lower = { id: "item_lower", variant_sku: FLIGHT.sku.toLowerCase() }

    expect(flightItems([lower])).toEqual([])
  })

  it("returns every flight line when several are bought", () => {
    const second = { id: "item_flight_2", variant_sku: FLIGHT.sku }

    expect(flightItems([flight, tin, second])).toEqual([flight, second])
  })
})
