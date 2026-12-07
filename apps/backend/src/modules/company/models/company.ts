import { model } from "@medusajs/framework/utils"
import { Employee } from "./employee"

export const Company = model.define("company", {
  id: model
    .id({
      prefix: "comp",
    })
    .primaryKey(),
  name: model.text(),
  email: model.text(),
  phone: model.text().nullable(),
  address: model.text().nullable(),
  city: model.text().nullable(),
  state: model.text().nullable(),
  zip: model.text().nullable(),
  country: model.text().nullable(),
  logo_url: model.text().nullable(),
  currency_code: model.text().nullable(),
  spending_limit_reset_frequency: model
    .enum(["never", "daily", "weekly", "monthly", "yearly"])
    .default("monthly"),
  status: model.enum(["pending", "approved", "rejected", "suspended"]).default("pending"),
  business_type: model.enum(["cafe", "shop", "other"]).nullable(),
  inquiry_types: model.json().nullable(),
  website_or_social: model.text().nullable(),
  expected_monthly_volume: model.text().nullable(),
  us_ein: model.text().nullable(),
  ca_gst_hst_number: model.text().nullable(),
  resale_certificate_file_id: model.text().nullable(),
  tax_exempt: model.boolean().default(false),
  approved_at: model.dateTime().nullable(),
  rejected_at: model.dateTime().nullable(),
  approved_by: model.text().nullable(),
  notes: model.text().nullable(),
  employees: model.hasMany(() => Employee),
})
