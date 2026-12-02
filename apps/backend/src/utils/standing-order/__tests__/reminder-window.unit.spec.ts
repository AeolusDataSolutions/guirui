import { isReminderDue } from "../run-plan"

const due = {
  enabled: true,
  orderStatus: "active",
  runStatus: "scheduled",
  companyStatus: "approved",
  skipNext: false,
  shipOn: "2027-01-12",
  today: "2027-01-08",
}

describe("isReminderDue", () => {
  it.each([
    ["on the reminder day, four days before shipping", "2027-01-08", true],
    ["the day after", "2027-01-09", true],
    ["two days before shipping, the day before the charge", "2027-01-10", true],
    ["the day before the reminder day", "2027-01-07", false],
    ["on the charge day", "2027-01-11", false],
    ["on the ship day", "2027-01-12", false],
    ["after the ship day", "2027-01-13", false],
  ])("is %s: %s", (_name, today, expected) => {
    expect(isReminderDue({ ...due, today })).toBe(expected)
  })

  it.each([
    ["the switch is off", { enabled: false }],
    ["the order is paused", { orderStatus: "paused" }],
    ["the order is canceled", { orderStatus: "canceled" }],
    ["the run was reminded already", { runStatus: "reminded" }],
    ["the run is being processed", { runStatus: "processing" }],
    ["the run has ended", { runStatus: "held" }],
    ["the company is not approved", { companyStatus: "suspended" }],
    ["the company is unknown", { companyStatus: null }],
    ["the next run is to be skipped", { skipNext: true }],
  ])("is not due when %s", (_name, changes) => {
    expect(isReminderDue({ ...due, ...changes })).toBe(false)
  })
})
