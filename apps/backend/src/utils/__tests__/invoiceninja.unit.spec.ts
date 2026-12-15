import {
  issueWholesaleInvoice,
  readInvoiceNinjaConfig,
  resolveInvoiceNinjaEntity,
  type InvoiceCompanyInput,
  type WholesaleInvoiceOrderInput,
} from "../invoiceninja"

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    arrayBuffer: async () => new ArrayBuffer(0),
  } as unknown as Response
}

function pdfResponse(text = "%PDF-1.4 sample"): Response {
  const bytes = Buffer.from(text, "utf8")
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  } as unknown as Response
}

const baseCompany: InvoiceCompanyInput = {
  id: "comp_01",
  name: "Cypress Coffee Roasters",
  email: "ap@cypress.test",
  phone: "415-555-0100",
  address: "100 Market St",
  city: "San Francisco",
  state: "CA",
  zip: "94105",
  country: "us",
  ca_gst_hst_number: "123456789RT0001",
  tax_exempt: true,
}

const baseOrder: WholesaleInvoiceOrderInput = {
  id: "order_01",
  display_id: 42,
  created_at: "2026-12-13T18:00:00.000Z",
  order_code: { code: "GR-1042" },
  email: "buyer@cypress.test",
  currency_code: "usd",
  shipping_total: 13.65,
  tax_total: 0,
  discount_total: 0,
  total: 193.65,
  metadata: {
    requisition_number: "PO-8841",
    invoice_recipient: "billing@cypress.test",
    notes: "Deliver to back door.",
  },
  billing_address: {
    first_name: "Maya",
    last_name: "Lin",
    address_1: "100 Market St",
    city: "San Francisco",
    province: "CA",
    postal_code: "94105",
    country_code: "us",
  },
  shipping_address: {
    address_1: "100 Market St",
    city: "San Francisco",
    province: "CA",
    postal_code: "94105",
    country_code: "us",
  },
  items: [
    {
      product_title: "03 Grove Matcha",
      title: "1 kg Bag",
      variant_sku: "GR-WS-03-1KG",
      unit_price: 90,
      quantity: 2,
    },
  ],
}

describe("Invoice Ninja utility", () => {
  it("routes US and Canada orders to their matching entity and token", () => {
    expect(resolveInvoiceNinjaEntity({ currency_code: "usd" })).toBe("us")
    expect(resolveInvoiceNinjaEntity({ currency_code: "cad" })).toBe("ca")
    expect(resolveInvoiceNinjaEntity({ shipping_address: { country_code: "CA" } })).toBe("ca")

    const env = {
      INVOICENINJA_API_URL: "https://invoice.example.test/",
      INVOICENINJA_US_TOKEN: "us-token",
      INVOICENINJA_CA_TOKEN: "ca-token",
    }
    expect(readInvoiceNinjaConfig("us", env)).toEqual({
      apiUrl: "https://invoice.example.test",
      token: "us-token",
      entity: "us",
    })
    expect(readInvoiceNinjaConfig("ca", env)).toEqual({
      apiUrl: "https://invoice.example.test",
      token: "ca-token",
      entity: "ca",
    })
    expect(readInvoiceNinjaConfig("us", {})).toBeUndefined()
  })

  it("returns undefined cleanly when Invoice Ninja is not configured", async () => {
    const fetchFn = jest.fn()
    const result = await issueWholesaleInvoice(baseOrder, baseCompany, { env: {}, fetchFn })
    expect(result).toBeUndefined()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it("creates client, issues paid US invoice with resale note, and downloads PDF", async () => {
    const calls: { url: string; method: string; body?: Record<string, unknown>; token?: string }[] = []
    const fetchFn = jest.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? "GET"
      const headers = (init?.headers ?? {}) as Record<string, string>
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined
      calls.push({ url, method, body, token: headers["X-API-TOKEN"] })

      if (url.includes("/api/v1/invoices?number=")) return jsonResponse({ data: [] })
      if (url.includes("/api/v1/clients?id_number=")) return jsonResponse({ data: [] })
      if (url.endsWith("/api/v1/clients") && method === "POST") return jsonResponse({ data: { id: "cli_123" } })
      if (url.includes("/api/v1/invoices?mark_sent=true&paid=true")) {
        return jsonResponse({
          data: {
            id: "inv_999",
            number: "GR-1042",
            invitations: [{ key: "invkey_abc" }],
          },
        })
      }
      if (url.includes("/api/v1/invoice/invkey_abc/download")) return pdfResponse("%PDF-1.4 invoice")
      throw new Error(`Unexpected URL: ${url}`)
    }) as unknown as typeof fetch

    const result = await issueWholesaleInvoice(baseOrder, baseCompany, {
      env: {
        INVOICENINJA_API_URL: "https://invoice.example.test",
        INVOICENINJA_US_TOKEN: "us-token",
      },
      fetchFn,
    })

    expect(result).toEqual({
      entity: "us",
      invoiceId: "inv_999",
      invoiceNumber: "GR-1042",
      invitationKey: "invkey_abc",
      pdf: {
        filename: "invoice-GR-1042.pdf",
        contentType: "application/pdf",
        content: Buffer.from("%PDF-1.4 invoice", "utf8").toString("base64"),
      },
    })

    const clientPost = calls.find((c) => c.url.endsWith("/api/v1/clients") && c.method === "POST")
    expect(clientPost?.token).toBe("us-token")
    expect(clientPost?.body).toMatchObject({
      name: "Cypress Coffee Roasters",
      id_number: "comp_01",
      vat_number: "",
    })
    expect(clientPost?.body?.contacts).toHaveLength(2)

    const invoicePost = calls.find((c) => c.url.includes("/api/v1/invoices?mark_sent=true&paid=true"))
    expect(invoicePost?.body).toMatchObject({
      client_id: "cli_123",
      number: "GR-1042",
      date: "2026-12-13",
      po_number: "PO-8841",
    })
    expect(String(invoicePost?.body?.public_notes)).toContain("Deliver to back door.")
    expect(String(invoicePost?.body?.public_notes)).toContain("Tax-exempt — Sale for resale")
    expect(invoicePost?.body?.line_items).toEqual([
      {
        product_key: "GR-WS-03-1KG",
        notes: "03 Grove Matcha — 1 kg Bag",
        cost: 90,
        quantity: 2,
      },
      {
        product_key: "SHIPPING",
        notes: "Shipping",
        cost: 13.65,
        quantity: 1,
      },
    ])
  })

  it("uses CA token and GST/HST line for Canadian orders", async () => {
    const calls: { url: string; method: string; body?: Record<string, unknown>; token?: string }[] = []
    const fetchFn = jest.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? "GET"
      const headers = (init?.headers ?? {}) as Record<string, string>
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined
      calls.push({ url, method, body, token: headers["X-API-TOKEN"] })

      if (url.includes("/api/v1/invoices?number=")) return jsonResponse({ data: [] })
      if (url.includes("/api/v1/clients?id_number=")) return jsonResponse({ data: [{ id: "cli_ca", id_number: "comp_01" }] })
      if (url.includes("/api/v1/invoices?mark_sent=true&paid=true")) {
        return jsonResponse({
          data: { id: "inv_ca", number: "GR-1042", invitations: [{ key: "key_ca" }] },
        })
      }
      if (url.includes("/api/v1/invoice/key_ca/download")) return pdfResponse("%PDF-1.4 ca")
      throw new Error(`Unexpected URL: ${url}`)
    }) as unknown as typeof fetch

    const caOrder: WholesaleInvoiceOrderInput = {
      ...baseOrder,
      currency_code: "cad",
      shipping_total: 15.95,
      tax_total: 2.07,
    }
    const result = await issueWholesaleInvoice(caOrder, baseCompany, {
      env: {
        INVOICENINJA_API_URL: "https://invoice.example.test",
        INVOICENINJA_CA_TOKEN: "ca-token",
      },
      fetchFn,
    })

    expect(result?.entity).toBe("ca")
    const invoicePost = calls.find((c) => c.url.includes("/api/v1/invoices?mark_sent=true&paid=true"))
    expect(invoicePost?.token).toBe("ca-token")
    expect(invoicePost?.body?.line_items).toContainEqual({
      product_key: "TAX",
      notes: "GST/HST",
      cost: 2.07,
      quantity: 1,
    })
  })

  it.each([
    ["usd", "us", "us-token"],
    ["cad", "ca", "ca-token"],
  ])("recovers an older %s invoice without saved metadata or a second create", async (currency, entity, token) => {
    const original = {
      id: `inv_${entity}`,
      number: "GR-1042",
      invitations: [{ key: `key_${entity}` }],
    }
    const invoices = [
      ...Array.from({ length: 6 }, (_, i) => ({ id: `new_${i}`, number: `GR-${1043 + i}` })),
      original,
    ]
    const pdf = `%PDF-1.4 original ${currency}`
    const fetchFn = jest.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input))
      expect(init?.method).toBe("GET")
      expect(new Headers(init?.headers).get("X-API-TOKEN")).toBe(token)

      if (url.pathname === "/api/v1/invoices") {
        // Invoice Ninja applies the exact number filter before paginating.
        // Unknown filters do not narrow the result.
        const number = url.searchParams.get("number")
        const records = number ? invoices.filter((invoice) => invoice.number === number) : invoices
        return jsonResponse({ data: records.slice(0, Number(url.searchParams.get("per_page") ?? 5)) })
      }
      if (url.pathname === `/api/v1/invoice/key_${entity}/download`) return pdfResponse(pdf)
      throw new Error(`Unexpected replay request: ${url.pathname}`)
    })

    const result = await issueWholesaleInvoice({ ...baseOrder, currency_code: currency, metadata: {} }, baseCompany, {
      env: {
        INVOICENINJA_API_URL: "https://invoice.example.test",
        INVOICENINJA_US_TOKEN: "us-token",
        INVOICENINJA_CA_TOKEN: "ca-token",
      },
      fetchFn,
    })

    expect(result).toMatchObject({
      entity,
      invoiceId: original.id,
      pdf: { filename: "invoice-GR-1042.pdf", content: Buffer.from(pdf).toString("base64") },
    })
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it("skips invoicing rather than using a shared token for a region with no token", async () => {
    const env = {
      INVOICENINJA_API_URL: "https://invoice.example.test",
      INVOICENINJA_US_TOKEN: "us-token",
      INVOICENINJA_API_TOKEN: "legacy-token",
    }
    const fetchFn = jest.fn()
    expect(readInvoiceNinjaConfig("us", env)?.token).toBe("us-token")
    expect(await issueWholesaleInvoice({ ...baseOrder, currency_code: "cad" }, baseCompany, {
      env,
      fetchFn,
    })).toBeUndefined()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it("reuses existing invoice metadata without calling POST /invoices again", async () => {
    const fetchFn = jest.fn(async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes("/api/v1/invoice/existing_key/download")) return pdfResponse("%PDF-1.4 reused")
      throw new Error(`Should only download PDF, got: ${url}`)
    }) as unknown as typeof fetch

    const result = await issueWholesaleInvoice(
      {
        ...baseOrder,
        metadata: {
          invoiceninja_invoice_id: "inv_existing",
          invoiceninja_invoice_number: "GR-1042",
          invoiceninja_invitation_key: "existing_key",
        },
      },
      baseCompany,
      {
        env: {
          INVOICENINJA_API_URL: "https://invoice.example.test",
          INVOICENINJA_US_TOKEN: "us-token",
        },
        fetchFn,
      },
    )

    expect(result?.invoiceId).toBe("inv_existing")
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it("extracts Medusa BigNumber objects for line item quantity, unit_price, shipping, and tax", async () => {
    let postedLineItems: unknown
    const fetchFn = jest.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? "GET"
      if (url.includes("/api/v1/invoices?number=")) return jsonResponse({ data: [] })
      if (url.includes("/api/v1/clients?id_number=")) return jsonResponse({ data: [{ id: "cli_123", id_number: "comp_01" }] })
      if (url.includes("/api/v1/invoices?mark_sent=true&paid=true") && method === "POST") {
        postedLineItems = JSON.parse(String(init?.body)).line_items
        return jsonResponse({ data: { id: "inv_bn", number: "GR-1042", invitations: [{ key: "k_bn" }] } })
      }
      if (url.includes("/api/v1/invoice/k_bn/download")) return pdfResponse("%PDF-1.4 bn")
      throw new Error(`Unexpected fetch: ${method} ${url}`)
    }) as unknown as typeof fetch

    await issueWholesaleInvoice(
      {
        ...baseOrder,
        shipping_total: { numeric_: 24.5 } as unknown as number,
        tax_total: { value: "12.34" } as unknown as number,
        discount_total: { valueOf: () => 10 } as unknown as number,
        items: [
          {
            product_title: "01 Mist",
            title: "1 kg",
            variant_sku: "GR-WS-01-1KG",
            quantity: { numeric_: 8 } as unknown as number,
            unit_price: { valueOf: () => 109 } as unknown as number,
          },
        ],
      },
      baseCompany,
      {
        env: {
          INVOICENINJA_API_URL: "https://invoice.example.test",
          INVOICENINJA_US_TOKEN: "us-token",
        },
        fetchFn,
      },
    )

    expect(postedLineItems).toEqual([
      { product_key: "GR-WS-01-1KG", notes: "01 Mist — 1 kg", cost: 109, quantity: 8 },
      { product_key: "SHIPPING", notes: "Shipping", cost: 24.5, quantity: 1 },
      { product_key: "DISCOUNT", notes: "Discount", cost: -10, quantity: 1 },
      { product_key: "TAX", notes: "Sales Tax", cost: 12.34, quantity: 1 },
    ])
  })
})
