import { emailAudience } from "../audience"

it.each([
  "Wholesale Application Received",
  "Wholesale Application Internal Notice",
  "Wholesale Application Approved",
  "Wholesale Application Rejected",
  "Wholesale Order Placed",
  "Wholesale Order Shipped",
  "Wholesale Order Delivered",
  "Wholesale Inquiry",
  "Standing Order Started",
  "Standing Order Payment Failed",
  "Standing Order Not Started",
])("treats %s as wholesale", (metricName) => {
  expect(emailAudience(metricName)).toBe("wholesale")
})

it.each([
  "Placed Order",
  "Shipped Order",
  "Delivered Order",
  "Shipment Needs Attention",
  "Chit Chats Label Needs Attention",
  "Requested Order Help",
  "Retail Subscription Started",
  "Retail Subscription Paused",
  "Partnership Inquiry",
  "Ambassador Welcome",
])("treats %s as retail", (metricName) => {
  expect(emailAudience(metricName)).toBe("retail")
})
