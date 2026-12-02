import { isInProgress, isOpenRun } from "../run-status"

describe("a run a buyer may still change", () => {
  it.each([
    [{ status: "scheduled" }, true, false],
    [{ status: "reminded" }, true, false],
    [{ status: "reminded", cart_id: "cart_1" }, false, true],
    [{ status: "processing", cart_id: "cart_1" }, false, true],
    [{ status: "processing", payment_intent_id: "pi_1" }, false, true],
    [{ status: "reminded", payment_intent_id: "pi_1" }, false, true],
    [{ status: "skipped" }, false, false],
    [{ status: "held", cart_id: "cart_1" }, false, false],
    [{ status: "succeeded", cart_id: "cart_1", payment_intent_id: "pi_1" }, false, false],
  ])("%o is open: %s, in progress: %s", (run, open, inProgress) => {
    expect(isOpenRun(run)).toBe(open)
    expect(isInProgress(run)).toBe(inProgress)
  })
})
