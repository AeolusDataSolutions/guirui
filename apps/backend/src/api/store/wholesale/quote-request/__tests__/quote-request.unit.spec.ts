import { emailAudience } from "../../../../../email/audience"
import { renderServiceEmail } from "../../../../../email/templates"
import { buildBulkQuoteInternalNotice } from "../../../../../utils/wholesale-events"
import { StoreWholesaleQuoteRequest } from "../validators"

describe("Wholesale bulk quote request", () => {
  it("validates structured quote request payloads", () => {
    const parsed = StoreWholesaleQuoteRequest.parse({
      product_title: "01 Mist · 1 kg",
      variant_sku: "GR-M01-1KG",
      quantity: "30",
      order_type: "recurring",
      cadence: "monthly",
      timeline: "within_2_weeks",
      currency_code: "usd",
      notes: "Interested in 01 Mist and 03 Grove.",
    })
    expect(parsed.quantity).toBe(30)
    expect(parsed.order_type).toBe("recurring")
    expect(parsed.cadence).toBe("monthly")

    expect(
      StoreWholesaleQuoteRequest.safeParse({
        product_title: "01 Mist",
        quantity: 0,
        order_type: "one_time",
        timeline: "within_2_weeks",
      }).success,
    ).toBe(false)
  })

  it("builds and renders the Wholesale Bulk Quote Request email on the wholesale audience", async () => {
    const payload = buildBulkQuoteInternalNotice(
      { id: "comp_1", name: "Cedar Cafe", country: "us" },
      { email: "buyer@cedar.test", first_name: "Maya", last_name: "Lin", phone: "415-555-0199" },
      {
        requestId: "req_1",
        productTitle: "01 Mist · 1 kg",
        variantSku: "GR-M01-1KG",
        quantity: 35,
        orderType: "recurring",
        cadence: "bimonthly",
        timeline: "one_to_two_months",
        currencyCode: "usd",
        notes: "Also interested in white-label tins.",
      },
      "cafes@guiruimatcha.com",
    )

    expect(payload.metricName).toBe("Wholesale Bulk Quote Request")
    expect(emailAudience(payload.metricName)).toBe("wholesale")
    expect(payload.properties).toMatchObject({
      CompanyName: "Cedar Cafe",
      BuyerName: "Maya Lin",
      BuyerEmail: "buyer@cedar.test",
      ProductTitle: "01 Mist · 1 kg",
      VariantSku: "GR-M01-1KG",
      Quantity: "35 kg",
      Currency: "USD",
      OrderType: "Recurring order (Every 2 months)",
      Timeline: "1–2 months",
      Notes: "Also interested in white-label tins.",
    })

    const rendered = await renderServiceEmail(payload)
    expect(rendered?.subject).toBe("Bulk quote request — Cedar Cafe")
    expect(rendered?.text).toContain("35 kg")
    expect(rendered?.text).toContain("Recurring order (Every 2 months)")
    expect(rendered?.text).toContain("GR-M01-1KG")
  })
})
