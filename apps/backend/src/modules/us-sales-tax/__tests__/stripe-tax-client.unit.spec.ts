import { MedusaError } from "@medusajs/framework/utils"
import { StripeTaxClient, StripeTaxError } from "../stripe-tax-client"
import type { CalcInput } from "../types"

type FakeCall = { url: string; init: RequestInit }

function fakeFetch(status: number, body: unknown, rawText?: string) {
  const calls: FakeCall[] = []
  const fetchFn = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => rawText ?? JSON.stringify(body),
    }
  })
  return { fetchFn, calls }
}

function headersOf(call: FakeCall): Record<string, string> {
  return call.init.headers as Record<string, string>
}

function formOf(call: FakeCall): URLSearchParams {
  return new URLSearchParams(String(call.init.body))
}

const input: CalcInput = {
  currency: "usd",
  address: {
    line1: "1 Pike St",
    city: "Seattle",
    state: "WA",
    postalCode: "98104",
    country: "US",
  },
  lines: [
    { amount: 1499, quantity: 1, taxCode: "txcd_41050008", reference: "li_1" },
    { amount: 4000, quantity: 2, taxCode: "txcd_99999999" },
  ],
  shippingCents: 300,
}

const calcResponse = {
  id: "taxcalc_123",
  amount_total: 6149,
  tax_amount_exclusive: 350,
  line_items: {
    has_more: false,
    data: [
      { amount: 1499, amount_tax: 154, reference: "li_1", tax_code: "txcd_41050008", quantity: 1 },
      { amount: 4000, amount_tax: 196, reference: "line_2", tax_code: "txcd_99999999", quantity: 2 },
    ],
  },
  shipping_cost: { amount: 300, amount_tax: 0 },
  tax_breakdown: [],
  customer_details: { address: { state: "WA" } },
}

function makeClient(fetchFn: ReturnType<typeof fakeFetch>["fetchFn"], extra = {}) {
  return new StripeTaxClient({ apiKey: "sk_test_123", fetchFn, ...extra })
}

describe("StripeTaxClient construction", () => {
  it("requires an api key", () => {
    expect(() => new StripeTaxClient({ apiKey: "" })).toThrow(MedusaError)
    expect(() => new StripeTaxClient({ apiKey: undefined as unknown as string })).toThrow(
      MedusaError
    )
  })
})

describe("StripeTaxClient.calculate", () => {
  it("posts a form-encoded calculation to the Stripe Tax API", async () => {
    const { fetchFn, calls } = fakeFetch(200, calcResponse)
    await makeClient(fetchFn).calculate(input)

    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe("https://api.stripe.com/v1/tax/calculations")
    expect(calls[0].init.method).toBe("POST")

    const headers = headersOf(calls[0])
    expect(headers.Authorization).toBe(
      `Basic ${Buffer.from("sk_test_123:").toString("base64")}`
    )
    expect(headers["Stripe-Version"]).toBe("2026-11-18.endive")
    expect(headers["Content-Type"]).toBe("application/x-www-form-urlencoded")
    expect(headers["Idempotency-Key"]).toBeUndefined()
  })

  it("encodes the address, lines, shipping and expand params", async () => {
    const { fetchFn, calls } = fakeFetch(200, calcResponse)
    await makeClient(fetchFn).calculate(input)
    const form = formOf(calls[0])

    expect(form.get("currency")).toBe("usd")
    expect(form.get("customer_details[address][line1]")).toBe("1 Pike St")
    expect(form.get("customer_details[address][city]")).toBe("Seattle")
    expect(form.get("customer_details[address][state]")).toBe("WA")
    expect(form.get("customer_details[address][postal_code]")).toBe("98104")
    expect(form.get("customer_details[address][country]")).toBe("US")
    expect(form.get("customer_details[address][line2]")).toBeNull()
    expect(form.get("customer_details[address_source]")).toBe("shipping")
    expect(form.get("line_items[0][amount]")).toBe("1499")
    expect(form.get("line_items[0][quantity]")).toBe("1")
    expect(form.get("line_items[0][tax_code]")).toBe("txcd_41050008")
    expect(form.get("line_items[0][reference]")).toBe("li_1")
    expect(form.get("line_items[1][amount]")).toBe("4000")
    expect(form.get("line_items[1][quantity]")).toBe("2")
    // Stripe rejects a calculation when any line has no reference, so a line
    // without one gets a positional reference.
    expect(form.get("line_items[1][reference]")).toBe("line_2")
    expect(form.get("shipping_cost[amount]")).toBe("300")
    expect(form.get("shipping_cost[tax_code]")).toBe("txcd_92010001")
    expect(form.get("expand[0]")).toBe("line_items")
  })

  it("omits the state from the request when the address has none", async () => {
    const { fetchFn, calls } = fakeFetch(200, calcResponse)
    await makeClient(fetchFn).calculate({
      ...input,
      address: { ...input.address, state: undefined },
    })
    const form = formOf(calls[0])

    expect(form.has("customer_details[address][state]")).toBe(false)
    expect(form.get("customer_details[address][postal_code]")).toBe("98104")
    expect(form.get("customer_details[address][country]")).toBe("US")
  })

  it("omits shipping_cost when there is no shipping", async () => {
    const { fetchFn, calls } = fakeFetch(200, { ...calcResponse, shipping_cost: null })
    const result = await makeClient(fetchFn).calculate({ ...input, shippingCents: 0 })

    expect(formOf(calls[0]).get("shipping_cost[amount]")).toBeNull()
    expect(result.shipping).toBeNull()
  })

  it("honors a custom api version and base url", async () => {
    const { fetchFn, calls } = fakeFetch(200, calcResponse)
    await makeClient(fetchFn, {
      apiVersion: "2030-01-01.test",
      baseUrl: "https://stripe.test",
    }).calculate(input)

    expect(calls[0].url).toBe("https://stripe.test/v1/tax/calculations")
    expect(headersOf(calls[0])["Stripe-Version"]).toBe("2030-01-01.test")
  })

  it("passes an abort signal so a hung request cannot block the cart", async () => {
    const { fetchFn, calls } = fakeFetch(200, calcResponse)
    await makeClient(fetchFn).calculate(input)
    expect(calls[0].init.signal).toBeDefined()
  })

  it("parses a successful calculation", async () => {
    const { fetchFn } = fakeFetch(200, calcResponse)
    const result = await makeClient(fetchFn).calculate(input)

    expect(result).toEqual({
      id: "taxcalc_123",
      lines: [
        { amount: 1499, amountTax: 154 },
        { amount: 4000, amountTax: 196 },
      ],
      shipping: { amount: 300, amountTax: 0 },
      totalTax: 350,
    })
  })

  it("maps a Stripe error body to StripeTaxError", async () => {
    const { fetchFn } = fakeFetch(400, {
      error: {
        type: "invalid_request_error",
        code: "customer_tax_location_invalid",
        message: "The customer's location isn't recognized.",
      },
    })

    const error = await makeClient(fetchFn)
      .calculate(input)
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(StripeTaxError)
    expect(error).toMatchObject({
      status: 400,
      code: "customer_tax_location_invalid",
      type: "invalid_request_error",
      message: "The customer's location isn't recognized.",
    })
  })

  it("maps a non-JSON error body to a generic StripeTaxError", async () => {
    const { fetchFn } = fakeFetch(502, undefined, "<html>Bad gateway</html>")

    const error = await makeClient(fetchFn)
      .calculate(input)
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(StripeTaxError)
    expect((error as StripeTaxError).status).toBe(502)
    expect((error as StripeTaxError).code).toBeUndefined()
    expect((error as StripeTaxError).message).toContain("502")
  })

  it("wraps network failures in a StripeTaxError", async () => {
    const fetchFn = jest.fn(async () => {
      throw new TypeError("fetch failed")
    })
    const error = await new StripeTaxClient({ apiKey: "sk_test_123", fetchFn })
      .calculate(input)
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(StripeTaxError)
    expect((error as StripeTaxError).status).toBe(0)
    expect((error as StripeTaxError).code).toBe("network_error")
    expect((error as StripeTaxError).message).toContain("fetch failed")
  })

  it("rejects a paginated line item list", async () => {
    const { fetchFn } = fakeFetch(200, {
      ...calcResponse,
      line_items: { ...calcResponse.line_items, has_more: true },
    })
    await expect(makeClient(fetchFn).calculate(input)).rejects.toBeInstanceOf(StripeTaxError)
  })

  it("rejects a response whose line count does not match the request", async () => {
    const { fetchFn } = fakeFetch(200, {
      ...calcResponse,
      line_items: { has_more: false, data: calcResponse.line_items.data.slice(0, 1) },
    })
    await expect(makeClient(fetchFn).calculate(input)).rejects.toBeInstanceOf(StripeTaxError)
  })

  it("rejects a 200 response that is not valid JSON", async () => {
    const { fetchFn } = fakeFetch(200, undefined, "not json")
    await expect(makeClient(fetchFn).calculate(input)).rejects.toBeInstanceOf(StripeTaxError)
  })

  it.each([
    ["missing id", { ...calcResponse, id: undefined }],
    ["no line items", { ...calcResponse, line_items: undefined }],
    [
      "non-numeric line amount",
      {
        ...calcResponse,
        line_items: {
          has_more: false,
          data: [
            { amount: "1499", amount_tax: 154 },
            { amount: 4000, amount_tax: 196 },
          ],
        },
      },
    ],
    ["missing shipping cost when shipping was sent", { ...calcResponse, shipping_cost: null }],
  ])("rejects a malformed response: %s", async (_label, body) => {
    const { fetchFn } = fakeFetch(200, body)
    await expect(makeClient(fetchFn).calculate(input)).rejects.toBeInstanceOf(StripeTaxError)
  })
})

describe("StripeTaxClient.createTransaction", () => {
  const args = {
    calculationId: "taxcalc_123",
    reference: "order_01",
    idempotencyKey: "us-sales-tax-commit-order_01",
  }

  it("posts create_from_calculation with an idempotency key", async () => {
    const { fetchFn, calls } = fakeFetch(200, { id: "tax_abc", object: "tax.transaction" })
    const result = await makeClient(fetchFn).createTransaction(args)

    expect(result).toEqual({ id: "tax_abc" })
    expect(calls[0].url).toBe(
      "https://api.stripe.com/v1/tax/transactions/create_from_calculation"
    )
    expect(calls[0].init.method).toBe("POST")
    expect(headersOf(calls[0])["Idempotency-Key"]).toBe("us-sales-tax-commit-order_01")
    expect(headersOf(calls[0]).Authorization).toMatch(/^Basic /)

    const form = formOf(calls[0])
    expect(form.get("calculation")).toBe("taxcalc_123")
    expect(form.get("reference")).toBe("order_01")
  })

  it("maps Stripe errors to StripeTaxError", async () => {
    const { fetchFn } = fakeFetch(400, {
      error: { type: "invalid_request_error", code: "resource_missing", message: "No such calculation" },
    })
    await expect(makeClient(fetchFn).createTransaction(args)).rejects.toMatchObject({
      name: "StripeTaxError",
      status: 400,
      code: "resource_missing",
    })
  })

  it("rejects a response without a transaction id", async () => {
    const { fetchFn } = fakeFetch(200, { object: "tax.transaction" })
    await expect(makeClient(fetchFn).createTransaction(args)).rejects.toBeInstanceOf(
      StripeTaxError
    )
  })
})

describe("StripeTaxClient.createReversal", () => {
  const args = {
    originalTransactionId: "tax_orig_1",
    reference: "refund:re_1",
    idempotencyKey: "us-sales-tax-refund-re_1",
    flatAmountCents: -1234,
  }

  it("posts a partial reversal with a negative flat amount and an idempotency key", async () => {
    const { fetchFn, calls } = fakeFetch(200, { id: "taxrev_1", object: "tax.transaction" })
    const result = await makeClient(fetchFn).createReversal(args)

    expect(result).toEqual({ id: "taxrev_1" })
    expect(calls[0].url).toBe("https://api.stripe.com/v1/tax/transactions/create_reversal")
    expect(calls[0].init.method).toBe("POST")
    expect(headersOf(calls[0])["Idempotency-Key"]).toBe("us-sales-tax-refund-re_1")
    expect(headersOf(calls[0]).Authorization).toMatch(/^Basic /)
    expect(headersOf(calls[0])["Stripe-Version"]).toBe("2026-11-18.endive")

    const form = formOf(calls[0])
    expect(form.get("mode")).toBe("partial")
    expect(form.get("original_transaction")).toBe("tax_orig_1")
    expect(form.get("reference")).toBe("refund:re_1")
    expect(form.get("flat_amount")).toBe("-1234")
  })

  it.each([0, -0, 1234, -12.5, Number.NaN, Number.NEGATIVE_INFINITY])(
    "rejects a flat amount that is not a negative integer: %p",
    async (flatAmountCents) => {
      const { fetchFn } = fakeFetch(200, { id: "taxrev_1" })

      await expect(
        makeClient(fetchFn).createReversal({ ...args, flatAmountCents })
      ).rejects.toMatchObject({ type: MedusaError.Types.INVALID_DATA })
      expect(fetchFn).not.toHaveBeenCalled()
    }
  )

  it("maps Stripe errors to StripeTaxError", async () => {
    const { fetchFn } = fakeFetch(400, {
      error: {
        type: "invalid_request_error",
        code: "tax_transaction_reversal_amount_too_large",
        message: "Reversal exceeds the original transaction",
      },
    })

    await expect(makeClient(fetchFn).createReversal(args)).rejects.toMatchObject({
      name: "StripeTaxError",
      status: 400,
      code: "tax_transaction_reversal_amount_too_large",
    })
  })

  it("rejects a response without an id", async () => {
    const { fetchFn } = fakeFetch(200, { object: "tax.transaction" })
    await expect(makeClient(fetchFn).createReversal(args)).rejects.toBeInstanceOf(StripeTaxError)
  })

  it("rejects a response that is not valid JSON", async () => {
    const { fetchFn } = fakeFetch(200, undefined, "nope")
    await expect(makeClient(fetchFn).createReversal(args)).rejects.toBeInstanceOf(StripeTaxError)
  })
})
