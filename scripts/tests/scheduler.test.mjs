import assert from "node:assert/strict"
import { createRequire } from "node:module"
import test from "node:test"

const backend = createRequire(new URL("../../apps/backend/package.json", import.meta.url))
const schedule = createRequire(backend.resolve("@medusajs/medusa"))("node-schedule")

test("Medusa schedules cron, one-time and recurring jobs", (t) => {
  const start = new Date("2099-01-01T00:01:00Z")
  const end = new Date("2099-01-01T00:06:00Z")
  function next(spec) {
    const job = schedule.scheduleJob(spec, () => {})
    assert.ok(job)
    t.after(() => job.cancel())
    return job.nextInvocation().getTime()
  }

  assert.equal(next(start), start.getTime())
  assert.equal(next({ rule: "*/5 * * * *", start, end, tz: "UTC" }), end.getTime() - 60000)
  assert.equal(new Date(next({ minute: 15, tz: "UTC" })).getUTCMinutes(), 15)
  assert.equal(schedule.scheduleJob("invalid cron", () => {}), null)
})
