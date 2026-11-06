import { guardStaffOnlyReturnFields, rejectStaffOnlyReturnFields } from "../return-guard"

const cleanBody = {
  order_id: "order_1",
  items: [{ id: "item_1", quantity: 1, reason_id: "reason_1", note: null }],
  return_shipping: { option_id: "so_return" },
  note: "Too bitter",
}

describe("rejectStaffOnlyReturnFields", () => {
  it("accepts a customer return body", () => {
    expect(rejectStaffOnlyReturnFields(cleanBody)).toEqual({ ok: true })
  })

  it("rejects receive_now set to true", () => {
    const result = rejectStaffOnlyReturnFields({ ...cleanBody, receive_now: true })
    expect(result).toEqual({
      ok: false,
      message: "receive_now can only be set by staff",
    })
  })

  it("rejects receive_now even when false, because it was set", () => {
    expect(rejectStaffOnlyReturnFields({ ...cleanBody, receive_now: false })).toMatchObject({
      ok: false,
    })
  })

  it("rejects a location_id", () => {
    expect(rejectStaffOnlyReturnFields({ ...cleanBody, location_id: "sloc_1" })).toEqual({
      ok: false,
      message: "location_id can only be set by staff",
    })
  })

  it("rejects a return shipping price of zero", () => {
    expect(
      rejectStaffOnlyReturnFields({
        ...cleanBody,
        return_shipping: { option_id: "so_return", price: 0 },
      })
    ).toEqual({ ok: false, message: "return_shipping.price can only be set by staff" })
  })

  it("rejects a non-zero return shipping price", () => {
    expect(
      rejectStaffOnlyReturnFields({
        ...cleanBody,
        return_shipping: { option_id: "so_return", price: 12.5 },
      })
    ).toMatchObject({ ok: false })
  })

  it("names every forbidden field that is present", () => {
    const result = rejectStaffOnlyReturnFields({
      ...cleanBody,
      receive_now: true,
      location_id: "sloc_1",
    })
    expect(result).toEqual({
      ok: false,
      message: "receive_now, location_id can only be set by staff",
    })
  })

  it("treats null and undefined as not set", () => {
    expect(
      rejectStaffOnlyReturnFields({
        ...cleanBody,
        receive_now: undefined,
        location_id: null,
        return_shipping: { option_id: "so_return", price: null },
      })
    ).toEqual({ ok: true })
  })

  it("lets non-object bodies through for the core validator to reject", () => {
    expect(rejectStaffOnlyReturnFields(null)).toEqual({ ok: true })
    expect(rejectStaffOnlyReturnFields("receive_now")).toEqual({ ok: true })
    expect(rejectStaffOnlyReturnFields(undefined)).toEqual({ ok: true })
  })

  it("ignores return_shipping when it is not an object", () => {
    expect(rejectStaffOnlyReturnFields({ ...cleanBody, return_shipping: "so_return" })).toEqual({
      ok: true,
    })
  })
})

describe("guardStaffOnlyReturnFields middleware", () => {
  function fakeResponse() {
    const res = {
      statusCode: 200,
      body: undefined as unknown,
      status: jest.fn(function (this: unknown, code: number) {
        res.statusCode = code
        return res
      }),
      json: jest.fn(function (payload: unknown) {
        res.body = payload
        return res
      }),
    }
    return res
  }

  it("responds 400 with invalid_data and does not call next for a staff-only field", () => {
    const req = { body: { ...cleanBody, receive_now: true } }
    const res = fakeResponse()
    const next = jest.fn()

    guardStaffOnlyReturnFields(req as never, res as never, next)

    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.body).toEqual({
      type: "invalid_data",
      message: "receive_now can only be set by staff",
    })
    expect(next).not.toHaveBeenCalled()
  })

  it("calls next for a clean customer body", () => {
    const req = { body: cleanBody }
    const res = fakeResponse()
    const next = jest.fn()

    guardStaffOnlyReturnFields(req as never, res as never, next)

    expect(next).toHaveBeenCalledTimes(1)
    expect(res.status).not.toHaveBeenCalled()
  })
})
