import { parcelState } from "../statuses"

it.each([
  ["received", "moving"],
  ["released", "moving"],
  ["in_transit", "moving"],
  ["inducted", "moving"],
  ["delivered", "delivered"],
  ["exception", "problem"],
  ["ready", null],
  ["unpaid", null],
  ["canceled", null],
  ["voided", null],
  ["resolved", null],
  ["something_new", null],
])("reads %s as %s", (status, state) => {
  expect(parcelState(status)).toBe(state)
})
