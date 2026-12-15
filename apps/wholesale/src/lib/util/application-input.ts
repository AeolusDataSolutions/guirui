export const businessTypes = ["cafe", "shop", "other"] as const
export const inquiryTypes = ["wholesale", "white_label"] as const
export type InquiryType = (typeof inquiryTypes)[number]
export const applicationCountries = ["us", "ca"] as const
export const certificateTypes = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const
const certificateMaxBytes = 4 * 1024 * 1024

export const requiredApplicationFields = {
  first_name: 100,
  email: 254,
} as const

export const optionalApplicationFields = {
  last_name: 100,
  phone: 40,
  name: 200,
  address: 200,
  city: 100,
  state: 100,
  zip: 20,
  website_or_social: 300,
  expected_monthly_volume: 200,
} as const

/** An invited company is approved unreviewed; a phone is required as well. */
export const invitedRequiredFields = [
  "name",
  "address",
  "city",
  "state",
  "zip",
] as const

export const applicationFieldMaxLengths = {
  ...requiredApplicationFields,
  ...optionalApplicationFields,
} as const

export type ApplicationInput = Record<
  keyof typeof requiredApplicationFields,
  string
> &
  Partial<Record<keyof typeof optionalApplicationFields, string>> & {
    country: (typeof applicationCountries)[number]
    business_type?: (typeof businessTypes)[number]
    inquiry_types?: InquiryType[]
    company_phone?: string
    us_ein?: string
    ca_gst_hst_number?: string
    resale_certificate?: File
  }

export function isEmptyFileSelection(file: File): boolean {
  if (file.size > 0) return false
  if (!file.name.trim()) return true
  return (
    (file.name === "undefined" || file.name === "blob") &&
    (!file.type || file.type === "application/octet-stream")
  )
}

export function getCertificateError(file: File) {
  if (file.size > certificateMaxBytes) return "fileSize"
  if (!certificateTypes.some((type) => type === file.type)) return "fileType"
  if (!file.size || file.name.length > 120) return "fileInvalid"
}

export function validateApplication(
  raw: Record<string, FormDataEntryValue | FormDataEntryValue[] | null>,
  { invited = false }: { invited?: boolean } = {}
):
  | { ok: true; value: ApplicationInput }
  | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const read = (field: string) => {
    const value = raw[field]
    return typeof value === "string" ? value.trim() : ""
  }

  const fields = Object.keys(
    requiredApplicationFields
  ) as (keyof typeof requiredApplicationFields)[]
  const required = Object.fromEntries(
    fields.map((field) => {
      const value = read(field)
      if (!value) errors[field] = "required"
      else if (value.length > requiredApplicationFields[field])
        errors[field] = "tooLong"
      return [field, value]
    })
  ) as Record<keyof typeof requiredApplicationFields, string>

  const optFields = Object.keys(
    optionalApplicationFields
  ) as (keyof typeof optionalApplicationFields)[]
  const optional = Object.fromEntries(
    optFields.map((field) => {
      const value = read(field)
      if (value.length > optionalApplicationFields[field])
        errors[field] = "tooLong"
      return [field, value || undefined]
    })
  ) as Partial<Record<keyof typeof optionalApplicationFields, string>>

  const { email } = required
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "email"

  const rawCountry = read("country")
  const country = rawCountry
    ? applicationCountries.find((code) => code === rawCountry)
    : "us"
  const rawBusinessType = read("business_type")
  const businessType = rawBusinessType
    ? businessTypes.find((type) => type === rawBusinessType)
    : undefined
  if (!country) errors.country = "country"
  if (rawBusinessType && !businessType) errors.business_type = "businessType"

  const rawInquiryEntry = raw.inquiry_types
  const rawInquiryList = Array.isArray(rawInquiryEntry)
    ? rawInquiryEntry
    : rawInquiryEntry !== null && rawInquiryEntry !== undefined
      ? [rawInquiryEntry]
      : []
  const parsedInquiryTypes: InquiryType[] = []
  for (const item of rawInquiryList) {
    if (typeof item !== "string") continue
    const trimmed = item.trim()
    if (!trimmed) continue
    const matched = inquiryTypes.find((type) => type === trimmed)
    if (!matched) {
      errors.inquiry_types = "inquiryTypes"
    } else if (!parsedInquiryTypes.includes(matched)) {
      parsedInquiryTypes.push(matched)
    }
  }

  const usEin = read("us_ein")
  const caGstHstNumber = read("ca_gst_hst_number")
  const companyPhone = read("company_phone")
  if (usEin && !/^\d{2}-?\d{7}$/.test(usEin)) errors.us_ein = "ein"
  if (caGstHstNumber && !/^\d{9}\s?RT\s?\d{4}$/.test(caGstHstNumber)) {
    errors.ca_gst_hst_number = "gstHst"
  }
  if (companyPhone.length > 40) errors.company_phone = "tooLong"

  if (invited) {
    for (const field of invitedRequiredFields) {
      if (!optional[field]) errors[field] = "required"
    }
    if (!companyPhone && !optional.phone) errors.company_phone = "required"
  }

  const file = raw.resale_certificate
  const certificate =
    country === "us" &&
    businessType === "shop" &&
    file instanceof File &&
    !isEmptyFileSelection(file)
      ? file
      : undefined

  const certificateError = certificate && getCertificateError(certificate)
  if (certificateError) errors.resale_certificate = certificateError

  if (!country || Object.keys(errors).length) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    value: {
      ...required,
      ...optional,
      country,
      business_type: businessType,
      inquiry_types: parsedInquiryTypes.length ? parsedInquiryTypes : undefined,
      company_phone: companyPhone || undefined,
      us_ein: country === "us" && usEin ? usEin : undefined,
      ca_gst_hst_number:
        country === "ca" && caGstHstNumber ? caGstHstNumber : undefined,
      resale_certificate: certificate,
    },
  }
}
