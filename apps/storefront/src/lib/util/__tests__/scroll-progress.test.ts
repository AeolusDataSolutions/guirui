import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { scrollProgress } from "../scroll-progress.ts"

describe("scrollProgress", () => {
  it("stays closed until the section reaches the top, and open once it has passed", () => {
    assert.equal(scrollProgress(500, 2400, 900), 0)
    assert.equal(scrollProgress(0, 2400, 900), 0)
    assert.equal(scrollProgress(-1500, 2400, 900), 1)
    assert.equal(scrollProgress(-4000, 2400, 900), 1)
  })

  it("is half open half way, and never goes backwards", () => {
    assert.equal(scrollProgress(-750, 2400, 900), 0.5)
    const steps = Array.from({ length: 31 }, (_, i) => scrollProgress(-50 * i, 2400, 900))
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i] >= steps[i - 1])
  })

  it("shows everything when there is nothing to scroll through", () => {
    assert.equal(scrollProgress(0, 600, 900), 1)
    assert.equal(scrollProgress(300, 900, 900), 1)
  })
})
