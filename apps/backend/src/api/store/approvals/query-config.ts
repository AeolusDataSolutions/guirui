import { storeSafeCompanyFieldsAt } from "../companies/query-config"

export const approvalFields = [
  "cart.*",
  "cart.items.*",
  "cart.customer.*",
  ...storeSafeCompanyFieldsAt("cart.company"),
  "cart.region.*",
  "cart.approvals.*",
]

export const approvalTransformQueryConfig = {
  defaults: approvalFields,
  isList: true,
}
