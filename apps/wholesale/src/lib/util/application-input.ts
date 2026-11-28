export const businessTypes = ["cafe", "shop", "other"] as const
export const applicationCountries = ["us", "ca"] as const
export const certificateTypes = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const
const certificateMaxBytes = 4 * 1024 * 1024

export const requiredApplicationFields = {
  first_name: 100,
  last_name: 100,
  email: 254,
  phone: 40,
  name: 200,
  address: 200,
  city: 100,
  state: 100,
  zip: 20,
  website_or_social: 300,
  expected_monthly_volume: 200,
} as const

export type ApplicationInput = Record<
  keyof typeof requiredApplicationFields,
  string
> & {
  country: (typeof applicationCountries)[number]
  business_type: (typeof businessTypes)[number]
  company_phone?: string
  us_ein?: string
  ca_gst_hst_number?: string
  resale_certificate?: File
}

export function getCertificateError(file: File) {
  if (file.size > certificateMaxBytes) return "fileSize"
  if (!certificateTypes.some((type) => type === file.type)) return "fileType"
  if (!file.size || file.name.length > 120) return "fileInvalid"
}

export function validateApplication(
  raw: Record<string, FormDataEntryValue | null>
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

  const { email } = required
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "email"

  const country = applicationCountries.find((code) => code === read("country"))
  const businessType = businessTypes.find(
    (type) => type === read("business_type")
  )
  if (!country) errors.country = "country"
  if (!businessType) errors.business_type = "businessType"

  const usEin = read("us_ein")
  const caGstHstNumber = read("ca_gst_hst_number")
  const companyPhone = read("company_phone")
  if (usEin && !/^\d{2}-?\d{7}$/.test(usEin)) errors.us_ein = "ein"
  if (caGstHstNumber && !/^\d{9}\s?RT\s?\d{4}$/.test(caGstHstNumber)) {
    errors.ca_gst_hst_number = "gstHst"
  }
  if (companyPhone.length > 40) errors.company_phone = "tooLong"

  const file = raw.resale_certificate
  const certificate =
    country === "us" &&
    businessType === "shop" &&
    file instanceof File &&
    file.name
      ? file
      : undefined

  const certificateError = certificate && getCertificateError(certificate)
  if (certificateError) errors.resale_certificate = certificateError

  if (!country || !businessType || Object.keys(errors).length) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    value: {
      ...required,
      country,
      business_type: businessType,
      company_phone: companyPhone || undefined,
      us_ein: country === "us" && usEin ? usEin : undefined,
      ca_gst_hst_number:
        country === "ca" && caGstHstNumber ? caGstHstNumber : undefined,
      resale_certificate: certificate,
    },
  }
}
