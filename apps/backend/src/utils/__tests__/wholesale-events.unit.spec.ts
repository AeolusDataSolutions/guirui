import {
  buildApplicationApproved,
  buildApplicationInternalNotice,
  buildApplicationReceived,
  buildApplicationRejected,
  buildWholesaleOrderPlaced,
} from "../wholesale-events"

const company = {
  id: "comp_01",
  name: "Test Cafe",
  business_type: "cafe",
  inquiry_types: ["wholesale", "white_label"],
  country: "US",
  website_or_social: "https://testcafe.example.com",
  expected_monthly_volume: "5 kg",
}
const customer = {
  email: "ada@testcafe.example.com",
  first_name: "Ada",
  last_name: "Buyer",
  phone: "+12065550100",
}

const saved = {
  WHOLESALE_URL: process.env.WHOLESALE_URL,
  STOREFRONT_URL: process.env.STOREFRONT_URL,
  FAIRE_DIRECT_URL: process.env.FAIRE_DIRECT_URL,
  MEDUSA_BACKEND_URL: process.env.MEDUSA_BACKEND_URL,
}

beforeEach(() => {
  process.env.WHOLESALE_URL = "https://wholesale.example.com"
  process.env.STOREFRONT_URL = "https://shop.example.com"
  process.env.MEDUSA_BACKEND_URL = "https://admin.example.com"
  delete process.env.FAIRE_DIRECT_URL
})

afterAll(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
})

describe("buildApplicationReceived", () => {
  it("goes to the applicant with the company details", () => {
    const event = buildApplicationReceived(company, customer)
    expect(event.metricName).toBe("Wholesale Application Received")
    expect(event.profile.email).toBe(customer.email)
    expect(event.properties).toMatchObject({
      CompanyName: "Test Cafe",
      BusinessType: "cafe",
      InquiryTypes: "Wholesale, White label",
      Country: "US",
    })
  })

  it("has a stable uniqueId", () => {
    expect(buildApplicationReceived(company, customer).uniqueId).toBe(
      buildApplicationReceived(company, customer).uniqueId,
    )
    expect(buildApplicationReceived(company, customer).uniqueId).toBeTruthy()
  })
})

describe("buildApplicationInternalNotice", () => {
  it("goes to the notify address with applicant, business and admin link", () => {
    const event = buildApplicationInternalNotice(
      company,
      customer,
      "cafes@example.com",
    )
    expect(event.metricName).toBe("Wholesale Application Internal Notice")
    expect(event.profile.email).toBe("cafes@example.com")
    expect(event.properties).toMatchObject({
      CompanyName: "Test Cafe",
      ApplicantEmail: customer.email,
      ApplicantName: "Ada Buyer",
      BusinessType: "cafe",
      InquiryTypes: "Wholesale, White label",
    })
    expect(String(event.properties.AdminURL)).toBe(
      "https://admin.example.com/app/companies/comp_01",
    )
  })

  it("has a stable uniqueId", () => {
    const a = buildApplicationInternalNotice(company, customer, "x@y.co")
    const b = buildApplicationInternalNotice(company, customer, "x@y.co")
    expect(a.uniqueId).toBe(b.uniqueId)
    expect(a.uniqueId).toBeTruthy()
  })
})

describe("buildApplicationApproved", () => {
  it("goes to the applicant with a login link on the wholesale host", () => {
    const event = buildApplicationApproved(company, customer)
    expect(event.metricName).toBe("Wholesale Application Approved")
    expect(event.profile.email).toBe(customer.email)
    expect(event.properties.LoginURL).toBe("https://wholesale.example.com/us/account")
    expect(JSON.stringify(event)).not.toContain("shop.example.com")
  })

  it("omits LoginURL when WHOLESALE_URL is unset", () => {
    delete process.env.WHOLESALE_URL
    expect(buildApplicationApproved(company, customer).properties).not.toHaveProperty(
      "LoginURL",
    )
  })

  it("has a stable uniqueId", () => {
    expect(buildApplicationApproved(company, customer).uniqueId).toBe(
      buildApplicationApproved(company, customer).uniqueId,
    )
  })
})

describe("buildApplicationRejected", () => {
  it("carries the reason and the Faire link when configured", () => {
    process.env.FAIRE_DIRECT_URL = "https://faire.example.com/direct/guirui"
    const event = buildApplicationRejected(company, customer, "Not a fit right now")
    expect(event.metricName).toBe("Wholesale Application Rejected")
    expect(event.profile.email).toBe(customer.email)
    expect(event.properties.Reason).toBe("Not a fit right now")
    expect(event.properties.FaireURL).toBe("https://faire.example.com/direct/guirui")
  })

  it("omits FaireURL when FAIRE_DIRECT_URL is unset", () => {
    expect(buildApplicationRejected(company, customer).properties).not.toHaveProperty(
      "FaireURL",
    )
  })

  it("has a stable uniqueId", () => {
    expect(buildApplicationRejected(company, customer).uniqueId).toBe(
      buildApplicationRejected(company, customer).uniqueId,
    )
  })
})

describe("buildWholesaleOrderPlaced", () => {
  const order = {
    id: "order_01",
    display_id: 12,
    email: "ada@testcafe.example.com",
    currency_code: "usd",
    total: 146.34,
    items: [
      {
        product_title: "Wholesale matcha",
        title: "variant",
        variant_sku: "wm-sku",
        quantity: 2,
        unit_price: 73.17,
      },
    ],
  }

  it("names the order by its public code when it has one", () => {
    const event = buildWholesaleOrderPlaced({ ...order, order_code: { code: "GR-7K3M9Q" } }, "Test Cafe")
    expect(event.properties.OrderNumber).toBe("GR-7K3M9Q")
  })

  it("builds the event with items and the wholesale account link", () => {
    const event = buildWholesaleOrderPlaced(order, "Test Cafe")
    expect(event.metricName).toBe("Wholesale Order Placed")
    expect(event.profile.email).toBe(order.email)
    expect(event.properties).toMatchObject({
      OrderId: "order_01",
      OrderNumber: "#12",
      CompanyName: "Test Cafe",
      Currency: "usd",
      Total: 146.34,
      Items: [{ ItemName: "Wholesale matcha", SKU: "wm-sku", Quantity: 2 }],
    })
    expect(event.properties.AccountURL).toBe("https://wholesale.example.com/us/account/orders")
  })

  it("omits AccountURL when WHOLESALE_URL is unset", () => {
    delete process.env.WHOLESALE_URL
    expect(buildWholesaleOrderPlaced(order, "Test Cafe").properties).not.toHaveProperty(
      "AccountURL",
    )
  })

  it("has no retail review, help or storefront links", () => {
    const json = JSON.stringify(buildWholesaleOrderPlaced(order, "Test Cafe"))
    expect(json).not.toContain("/review/")
    expect(json).not.toContain("/order/help/")
    expect(json).not.toContain("shop.example.com")
  })

  it("has a stable uniqueId", () => {
    expect(buildWholesaleOrderPlaced(order, "Test Cafe").uniqueId).toBe(
      buildWholesaleOrderPlaced(order, "Test Cafe").uniqueId,
    )
  })
})
