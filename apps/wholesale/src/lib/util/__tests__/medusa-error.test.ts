import assert from "node:assert/strict"
import { test } from "node:test"
import medusaError from "../medusa-error.ts"

test("commerce failures log only bounded fields and return safe messages", () => {
  const logs: [string, { operation: string; status?: number; code?: string; correlationId: string }][] = []
  const originalError = console.error
  console.error = (...args: typeof logs[number]) => { logs.push(args) }
  const secret = "guest@example.com?token=private"
  try {
    for (const failure of [
      {
        config: { url: secret, baseURL: "https://example.com" },
        response: {
          status: 400,
          data: { message: secret, type: "invalid_data" },
          headers: { authorization: secret, "x-request-id": secret },
        },
      },
      { request: secret, type: secret, code: secret, status: secret },
      { message: secret, status: 401 },
      null,
    ]) {
      assert.throws(() => medusaError(failure), (error: unknown) =>
        error instanceof Error && !error.message.includes(secret)
      )
    }
  } finally {
    console.error = originalError
  }
  assert.equal(logs.length, 4)
  assert.ok(!JSON.stringify(logs).includes(secret))
  const first = logs[0][1]
  assert.equal(first.operation, "medusa")
  assert.equal(first.status, 400)
  assert.equal(first.code, "invalid_data")
  assert.match(first.correlationId, /^[a-f0-9-]{36}$/)
  assert.equal(logs[1][1].status, undefined)
  assert.equal(logs[2][1].status, 401)
})
