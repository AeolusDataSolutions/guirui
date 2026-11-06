import { MedusaError } from "@medusajs/framework/utils"
import { POST } from "../route"
import { createProductReviewWorkflow } from "../../../../workflows/create-product-review"

jest.mock("../../../../workflows/create-product-review", () => ({
  createProductReviewWorkflow: jest.fn(),
}))

const workflowMock = createProductReviewWorkflow as unknown as jest.Mock

function mockWorkflowError(error: unknown) {
  workflowMock.mockReturnValue({ run: jest.fn().mockRejectedValue(error) })
}

function fakeResponse() {
  const res = { statusCode: 0, body: undefined as unknown }
  return {
    res: {
      status: jest.fn((code: number) => {
        res.statusCode = code
        return { json: (body: unknown) => { res.body = body } }
      }),
    },
    result: res,
  }
}

async function postAsCustomer(error: unknown) {
  mockWorkflowError(error)
  const { res, result } = fakeResponse()
  const req = {
    scope: {},
    auth_context: { actor_id: "cus_1" },
    validatedBody: {
      order_id: "order_1",
      product_id: "prod_a",
      rating: 5,
      display_name: "Jo",
      publish_consent: true,
    },
  }
  await POST(req as unknown as Parameters<typeof POST>[0], res as unknown as Parameters<typeof POST>[1])
  return result
}

describe("POST /store/reviews error mapping", () => {
  beforeEach(() => {
    workflowMock.mockReset()
  })

  it("returns 409 for a duplicate that arrives as a plain { type, message } object", async () => {
    const result = await postAsCustomer({
      type: "duplicate_error",
      message: "A review for this product already exists",
    })
    expect(result.statusCode).toBe(409)
    expect(result.body).toEqual({ message: "A review for this product already exists" })
  })

  it("returns 403 for a not-owner error that arrives as a plain object", async () => {
    const result = await postAsCustomer({
      type: "not_allowed",
      message: "You can only review products from your own orders",
    })
    expect(result.statusCode).toBe(403)
  })

  it("returns 400 for invalid data that arrives as a plain object", async () => {
    const result = await postAsCustomer({ type: "invalid_data", message: "bad" })
    expect(result.statusCode).toBe(400)
  })

  it("maps a MedusaError instance the same way", async () => {
    const result = await postAsCustomer(new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "dup"))
    expect(result.statusCode).toBe(409)
    expect(result.body).toEqual({ message: "dup" })
  })

  it("rethrows errors it does not map", async () => {
    await expect(postAsCustomer({ type: "unexpected_state", message: "boom" })).rejects.toEqual({
      type: "unexpected_state",
      message: "boom",
    })
  })

  it("returns 201 with the review id and status on success", async () => {
    workflowMock.mockReturnValue({ run: jest.fn().mockResolvedValue({ result: { id: "prev_1", status: "pending" } }) })
    const { res, result } = fakeResponse()
    await POST(
      {
        scope: {},
        auth_context: { actor_id: "cus_1" },
        validatedBody: { order_id: "order_1", product_id: "prod_a", rating: 4, display_name: "Jo", publish_consent: true },
      } as unknown as Parameters<typeof POST>[0],
      res as unknown as Parameters<typeof POST>[1]
    )
    expect(result.statusCode).toBe(201)
    expect(result.body).toEqual({ review: { id: "prev_1", status: "pending" } })
  })
})
