import { allowedFields } from "../../../utils/allowed-fields"
import { storeSafeCompanyFieldsAt } from "../companies/query-config"

export const cartFields = [
  "id",
  "*items",
  "*customer",
  ...storeSafeCompanyFieldsAt("company"),
  "*region",
  "currency_code",
]

export const retrieveCartTransformQueryConfig = {
  defaults: cartFields,
  allowed: allowedFields(cartFields),
  isList: false,
}
