import {
  cancelIntent,
  confirmIntent,
  findIntentsForRun,
  isDefiniteRefusal,
  refundIntent,
  retrieveIntent,
  retrievePaymentMethod,
  StripeRequestError,
  type StripeDeps,
} from "../stripe-intents"

type Reply = { status: number; body: unknown } | Error

const body = (changes: Record<string, unknown> = {}) => ({
  id: "pi_1",
  object: "payment_intent",
  status: "requires_confirmation",
  amount: 12345,
  currency: "usd",
  customer: "cus_1",
  payment_method: "pm_1",
  metadata: { standing_order_run_id: "run_1", session_id: "payses_1" },
  latest_charge: null,
  ...changes,
})

function fakeStripe(...replies: Reply[]) {
  const calls: { method: string; url: string; headers: Record<string, string>; form: URLSearchParams }[] = []
  const fetch = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({
      method: String(init.method),
      url,
      headers: init.headers as Record<string, string>,
      form: new URLSearchParams(String(init.body ?? "")),
    })
    const reply = replies.shift()
    if (!reply) {
      throw new Error("Unexpected request")
    }
    if (reply instanceof Error) {
      throw reply
    }
    return { ok: reply.status < 300, status: reply.status, text: async () => JSON.stringify(reply.body) }
  })
  const deps: StripeDeps = { fetch, apiKey: "sk_test_secret" }
  return { deps, calls }
}

const ok = (value: unknown): Reply => ({ status: 200, body: value })
const failed = (status: number, error: Record<string, unknown>): Reply => ({ status, body: { error } })

const CONFIRM = { paymentMethod: "pm_1", idempotencyKey: "standing-order-run-run_1-1" }

describe("retrieveIntent", () => {
  it("reads the intent with its latest charge", async () => {
    const { deps, calls } = fakeStripe(ok(body()))
    await expect(retrieveIntent("pi_1", deps)).resolves.toEqual({
      id: "pi_1",
      status: "requires_confirmation",
      amount: 12345,
      currency: "usd",
      customerId: "cus_1",
      paymentMethodId: "pm_1",
      refunded: false,
      error: null,
      metadata: { standing_order_run_id: "run_1", session_id: "payses_1" },
    })
    expect(calls[0].method).toBe("GET")
    expect(calls[0].url).toBe("https://api.stripe.com/v1/payment_intents/pi_1?expand%5B%5D=latest_charge")
    expect(calls[0].headers.Authorization).toBe("Bearer sk_test_secret")
    expect(calls[0].headers["Idempotency-Key"]).toBeUndefined()
  })

  it.each([
    ["in full", { refunded: true, amount_refunded: 12345 }],
    ["in part", { refunded: false, amount_refunded: 1 }],
  ])("sees a charge refunded %s", async (_name, latest_charge) => {
    const { deps } = fakeStripe(ok(body({ status: "succeeded", latest_charge })))
    expect((await retrieveIntent("pi_1", deps)).refunded).toBe(true)
  })

  it("keeps the code of the last error, not its text", async () => {
    const last_payment_error = { code: "card_declined", decline_code: "insufficient_funds", message: "4242 no" }
    const { deps } = fakeStripe(ok(body({ last_payment_error })))
    expect((await retrieveIntent("pi_1", deps)).error).toBe("card_declined: insufficient_funds")
  })

  it("throws when the answer is not an intent", async () => {
    const { deps } = fakeStripe(ok({ id: "pi_1" }))
    await expect(retrieveIntent("pi_1", deps)).rejects.toThrow(/not a payment intent/i)
  })

  it.each([404, 401, 429, 500, 503])("throws on a %s", async (status) => {
    const { deps } = fakeStripe(failed(status, { type: "api_error", message: "sk_test_secret" }))
    const error = await retrieveIntent("pi_1", deps).catch((e) => e)
    expect(error).toBeInstanceOf(StripeRequestError)
    expect(error.status).toBe(status)
    expect(error.message).not.toContain("sk_test")
  })

  it("refuses to call Stripe without a key", async () => {
    const { deps, calls } = fakeStripe()
    await expect(retrieveIntent("pi_1", { ...deps, apiKey: undefined })).rejects.toThrow(/not configured/)
    expect(calls).toHaveLength(0)
  })

  it("refuses an id that is not an intent's", async () => {
    const { deps, calls } = fakeStripe()
    await expect(retrieveIntent("../refunds", deps)).rejects.toThrow(/Invalid/)
    expect(calls).toHaveLength(0)
  })
})

describe("confirmIntent", () => {
  it("confirms off-session with the run's idempotency key", async () => {
    const { deps, calls } = fakeStripe(ok(body({ status: "succeeded" })))
    const intent = await confirmIntent("pi_1", CONFIRM, deps)
    expect(intent.status).toBe("succeeded")
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ method: "POST", url: "https://api.stripe.com/v1/payment_intents/pi_1/confirm" })
    expect(calls[0].headers["Idempotency-Key"]).toBe("standing-order-run-run_1-1")
    expect(calls[0].headers["Content-Type"]).toBe("application/x-www-form-urlencoded")
    expect(calls[0].form.get("off_session")).toBe("true")
    expect(calls[0].form.get("payment_method")).toBe("pm_1")
  })

  it("returns the declined intent on a 402", async () => {
    const { deps, calls } = fakeStripe(
      failed(402, {
        type: "card_error",
        code: "card_declined",
        payment_intent: body({
          status: "requires_payment_method",
          payment_method: null,
          last_payment_error: { code: "card_declined" },
        }),
      }),
    )
    await expect(confirmIntent("pi_1", CONFIRM, deps)).resolves.toMatchObject({
      status: "requires_payment_method",
      error: "card_declined",
    })
    expect(calls).toHaveLength(1)
  })

  it("reads the intent when a 402 does not carry it", async () => {
    const { deps, calls } = fakeStripe(
      failed(402, { type: "card_error" }),
      ok(body({ status: "requires_payment_method" })),
    )
    expect((await confirmIntent("pi_1", CONFIRM, deps)).status).toBe("requires_payment_method")
    expect(calls.map(({ method }) => method)).toEqual(["POST", "GET"])
  })

  it("decides from the intent when the key was used with another card", async () => {
    const { deps, calls } = fakeStripe(
      failed(400, { type: "idempotency_error" }),
      ok(body({ status: "succeeded" })),
    )
    expect((await confirmIntent("pi_1", { ...CONFIRM, paymentMethod: "pm_2" }, deps)).status).toBe("succeeded")
    expect(calls.map(({ method }) => method)).toEqual(["POST", "GET"])
    expect(calls[0].headers["Idempotency-Key"]).toBe("standing-order-run-run_1-1")
  })

  it("decides from the intent when it was already confirmed", async () => {
    const { deps } = fakeStripe(
      failed(400, { type: "invalid_request_error", code: "payment_intent_unexpected_state" }),
      ok(body({ status: "succeeded" })),
    )
    expect((await confirmIntent("pi_1", CONFIRM, deps)).status).toBe("succeeded")
  })

  it.each([401, 403, 404, 409, 429, 500, 502])("throws on a %s, which settles nothing", async (status) => {
    const { deps, calls } = fakeStripe(failed(status, { type: "api_error" }))
    await expect(confirmIntent("pi_1", CONFIRM, deps)).rejects.toBeInstanceOf(StripeRequestError)
    expect(calls).toHaveLength(1)
  })

  it("throws on a lost connection", async () => {
    const { deps } = fakeStripe(new TypeError("fetch failed"))
    const error = await confirmIntent("pi_1", CONFIRM, deps).catch((e) => e)
    expect(error).toBeInstanceOf(StripeRequestError)
    expect(error.status).toBeNull()
  })
})

describe("refundIntent", () => {
  const REFUND = { idempotencyKey: "standing-order-refund-run_1" }

  it("refunds the intent once per key", async () => {
    const { deps, calls } = fakeStripe(ok({ id: "re_1", status: "succeeded" }))
    await refundIntent("pi_1", REFUND, deps)
    expect(calls[0]).toMatchObject({ method: "POST", url: "https://api.stripe.com/v1/refunds" })
    expect(calls[0].headers["Idempotency-Key"]).toBe("standing-order-refund-run_1")
    expect(calls[0].form.get("payment_intent")).toBe("pi_1")
    expect(calls[0].form.get("amount")).toBeNull()
  })

  it("treats an already refunded charge as done", async () => {
    const { deps } = fakeStripe(failed(400, { type: "invalid_request_error", code: "charge_already_refunded" }))
    await expect(refundIntent("pi_1", REFUND, deps)).resolves.toBeUndefined()
  })

  it.each([400, 402, 500])("throws on any other %s", async (status) => {
    const { deps } = fakeStripe(failed(status, { type: "api_error", code: "other" }))
    await expect(refundIntent("pi_1", REFUND, deps)).rejects.toBeInstanceOf(StripeRequestError)
  })
})

describe("cancelIntent", () => {
  it("cancels an intent that was not confirmed", async () => {
    const { deps, calls } = fakeStripe(ok(body()), ok(body({ status: "canceled" })))
    expect((await cancelIntent("pi_1", deps)).status).toBe("canceled")
    expect(calls.map(({ method, url }) => [method, url.split("?")[0]])).toEqual([
      ["GET", "https://api.stripe.com/v1/payment_intents/pi_1"],
      ["POST", "https://api.stripe.com/v1/payment_intents/pi_1/cancel"],
    ])
  })

  it.each(["succeeded", "processing", "requires_capture", "canceled"])(
    "never sends a cancel for an intent that is %s",
    async (status) => {
      const { deps, calls } = fakeStripe(ok(body({ status })))
      expect((await cancelIntent("pi_1", deps)).status).toBe(status)
      expect(calls).toHaveLength(1)
    },
  )

  it("reads the intent again when the cancel is refused", async () => {
    const { deps } = fakeStripe(
      ok(body()),
      failed(400, { type: "invalid_request_error", code: "payment_intent_unexpected_state" }),
      ok(body({ status: "succeeded" })),
    )
    expect((await cancelIntent("pi_1", deps)).status).toBe("succeeded")
  })

  it("throws on a server error", async () => {
    const { deps } = fakeStripe(ok(body()), failed(500, { type: "api_error" }))
    await expect(cancelIntent("pi_1", deps)).rejects.toBeInstanceOf(StripeRequestError)
  })
})

describe("retrievePaymentMethod", () => {
  it("reads the type, owner and card", async () => {
    const { deps, calls } = fakeStripe(
      ok({ id: "pm_1", type: "card", customer: "cus_1", card: { brand: "visa", last4: "4242" } }),
    )
    await expect(retrievePaymentMethod("pm_1", deps)).resolves.toEqual({
      id: "pm_1",
      type: "card",
      customerId: "cus_1",
      brand: "visa",
      last4: "4242",
    })
    expect(calls[0].url).toBe("https://api.stripe.com/v1/payment_methods/pm_1")
  })

  it("returns null when Stripe does not have it", async () => {
    const { deps } = fakeStripe(failed(404, { type: "invalid_request_error", code: "resource_missing" }))
    await expect(retrievePaymentMethod("pm_1", deps)).resolves.toBeNull()
  })

  it("throws on a server error", async () => {
    const { deps } = fakeStripe(failed(500, { type: "api_error" }))
    await expect(retrievePaymentMethod("pm_1", deps)).rejects.toBeInstanceOf(StripeRequestError)
  })
})

describe("findIntentsForRun", () => {
  it("lists the customer's intents since a time and keeps the run's", async () => {
    const { deps, calls } = fakeStripe(
      ok({
        data: [
          body({ id: "pi_other", metadata: { standing_order_run_id: "run_2" } }),
          body({ id: "pi_mine" }),
          body({ id: "pi_bare", metadata: {} }),
        ],
        has_more: false,
      }),
    )
    const found = await findIntentsForRun({ customerId: "cus_1", runId: "run_1", since: new Date(1_000_000) }, deps)
    expect(found.map(({ id }) => id)).toEqual(["pi_mine"])
    const url = new URL(calls[0].url)
    expect(Object.fromEntries(url.searchParams)).toEqual({ customer: "cus_1", "created[gte]": "1000", limit: "100" })
  })

  it("reads every page", async () => {
    const { deps, calls } = fakeStripe(
      ok({ data: [body({ id: "pi_a" })], has_more: true }),
      ok({ data: [body({ id: "pi_b" })], has_more: false }),
    )
    const found = await findIntentsForRun({ customerId: "cus_1", runId: "run_1", since: new Date(0) }, deps)
    expect(found.map(({ id }) => id)).toEqual(["pi_a", "pi_b"])
    expect(new URL(calls[1].url).searchParams.get("starting_after")).toBe("pi_a")
  })
})

describe("isDefiniteRefusal", () => {
  it.each([400, 401, 402, 403, 404, 422])("is true for a %s: asking again will not help", (status) => {
    expect(isDefiniteRefusal(new StripeRequestError(status))).toBe(true)
  })

  it.each([409, 429, 500, 503, null])("is false for %s: the outcome is open", (status) => {
    expect(isDefiniteRefusal(new StripeRequestError(status))).toBe(false)
  })

  it("is false for anything that is not Stripe's answer", () => {
    expect(isDefiniteRefusal(new Error("Stripe is not configured."))).toBe(false)
  })
})

describe("cancelIntent when Stripe refuses for good", () => {
  it.each([403, 404])("keeps the intent as last read on a %s", async (status) => {
    const { deps } = fakeStripe(ok(body()), failed(status, { type: "invalid_request_error" }), failed(status, {}))
    expect((await cancelIntent("pi_1", deps)).status).toBe("requires_confirmation")
  })

  it.each([409, 429])("throws on a %s", async (status) => {
    const { deps } = fakeStripe(ok(body()), failed(status, { type: "api_error" }))
    await expect(cancelIntent("pi_1", deps)).rejects.toBeInstanceOf(StripeRequestError)
  })
})
