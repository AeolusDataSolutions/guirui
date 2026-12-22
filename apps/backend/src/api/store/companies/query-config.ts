import { allowedFields } from "../../../utils/allowed-fields"

/* Store Company Query Config */
/**
 * The only company columns a buyer may see. Internal fields (notes,
 * approved_by, approved_at, tax IDs, resale certificate and the like) must
 * never be selected by a store route, so every store selector that reaches a
 * company goes through this list instead of a wildcard.
 */
export const storeSafeCompanyColumns = [
  "id",
  "name",
  "logo_url",
  "email",
  "phone",
  "address",
  "city",
  "state",
  "zip",
  "country",
  "currency_code",
  "status",
  "business_type",
  "inquiry_types",
  "tax_exempt",
]

/** Prefixes the safe columns, e.g. storeSafeCompanyFieldsAt("cart.company"). */
export const storeSafeCompanyFieldsAt = (path: string): string[] =>
  storeSafeCompanyColumns.map((column) => `${path}.${column}`)

export const storeCompanyFields = [
  ...storeSafeCompanyColumns,
  "*employees",
  "*approval_settings",
]

const storeCompanyAllowedFields = allowedFields(storeCompanyFields, [
  "spending_limit_reset_frequency",
  "employees.customer",
])

export const storeCompanyQueryConfig = {
  list: {
    defaults: storeCompanyFields,
    allowed: storeCompanyAllowedFields,
    isList: true,
  },
  retrieve: {
    defaults: storeCompanyFields,
    allowed: storeCompanyAllowedFields,
    isList: false,
  },
}

/* Store Employee Query Config */
export const storeEmployeeFields = [
  "id",
  "spending_limit",
  "is_admin",
  "customer_id",
  "*customer",
  "company_id",
  ...storeSafeCompanyFieldsAt("company"),
]

const storeEmployeeAllowedFields = allowedFields(storeEmployeeFields)

export const storeEmployeeQueryConfig = {
  list: {
    defaults: storeEmployeeFields,
    allowed: storeEmployeeAllowedFields,
    isList: true,
  },
  retrieve: {
    defaults: storeEmployeeFields,
    allowed: storeEmployeeAllowedFields,
    isList: false,
  },
}

/* Store Approval Settings Query Config */
type ApprovalSettingsField =
  | "id"
  | "company_id"
  | "requires_admin_approval"
  | "requires_sales_manager_approval"
  | "created_at"
  | "updated_at"
  | "deleted_at"

export const storeApprovalSettingsFields: ApprovalSettingsField[] = [
  "id",
  "company_id",
  "requires_admin_approval",
  "requires_sales_manager_approval",
  "created_at",
  "updated_at",
  "deleted_at",
]

export const storeApprovalSettingsQueryConfig = {
  retrieve: {
    defaults: storeApprovalSettingsFields,
    allowed: allowedFields(storeApprovalSettingsFields),
    isList: false,
  },
}
