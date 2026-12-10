import { guardPaginationQuery } from "../guard-pagination-query"

const makeReq = (query: Record<string, unknown>) =>
  ({ query }) as unknown as Parameters<typeof guardPaginationQuery>[0]

const makeRes = () => {
  const res = { status: jest.fn(), json: jest.fn() }
  res.status.mockReturnValue(res)
  return res as unknown as Parameters<typeof guardPaginationQuery>[1]
}

it("lets normal pagination through", () => {
  const next = jest.fn()

  guardPaginationQuery(makeReq({ limit: "20", offset: "40" }), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})

it("lets a limit of zero through", () => {
  const next = jest.fn()

  guardPaginationQuery(makeReq({ limit: "0" }), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})

it("rejects a negative offset with a client error", () => {
  const next = jest.fn()
  const res = makeRes()

  guardPaginationQuery(makeReq({ offset: "-5" }), res, next)

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(400)
})

it("rejects a negative limit", () => {
  const next = jest.fn()
  const res = makeRes()

  guardPaginationQuery(makeReq({ limit: "-1" }), res, next)

  expect(res.status).toHaveBeenCalledWith(400)
})

it("rejects a negative value in a repeated parameter", () => {
  const next = jest.fn()
  const res = makeRes()

  guardPaginationQuery(makeReq({ limit: ["5", "-5"] }), res, next)

  expect(res.status).toHaveBeenCalledWith(400)
})

it("leaves other query keys alone", () => {
  const next = jest.fn()

  guardPaginationQuery(makeReq({ q: "-5", order: "-created_at" }), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})
