import { allowedFields } from "../../../utils/allowed-fields"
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
  allowed: allowedFields(approvalFields, ["created_at", "updated_at"]),
  isList: true,
}
