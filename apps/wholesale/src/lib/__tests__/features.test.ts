import assert from "node:assert/strict"
import { it } from "node:test"

import { features } from "../features.ts"

it("hides quotes, approvals and employee invites at launch", () => {
  assert.deepEqual(features, {
    quotes: false,
    approvals: false,
    employeeInvites: false,
  })
})
