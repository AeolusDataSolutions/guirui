/* Entity: Company */

import { CustomerGroupDTO } from "@medusajs/framework/types"
import { CustomerDTO } from "@medusajs/framework/types"
import { ModuleApprovalSettings } from "../approval/module"
import type { BusinessType, CompanyStatus, InquiryType } from "../../utils/wholesale"

export enum ModuleCompanySpendingLimitResetFrequency {
  NEVER = "never",
  DAILY = "daily",
  WEEKLY = "weekly",
  MONTHLY = "monthly",
  YEARLY = "yearly",
}

export type ModuleCompany = {
  id: string
  name: string
  phone: string
  email: string
  address: string | null
  city: string | null
  state: string | null
  zip: string | null
  country: string | null
  logo_url: string | null
  currency_code: string | null
  spending_limit_reset_frequency: ModuleCompanySpendingLimitResetFrequency
  status: CompanyStatus
  business_type: BusinessType | null
  inquiry_types: InquiryType[] | null
  website_or_social: string | null
  expected_monthly_volume: string | null
  us_ein: string | null
  ca_gst_hst_number: string | null
  resale_certificate_file_id: string | null
  tax_exempt: boolean
  approved_at: Date | null
  rejected_at: Date | null
  approved_by: string | null
  notes: string | null
  created_at: Date
  updated_at: Date
  customer_group: CustomerGroupDTO
  approval_settings: ModuleApprovalSettings
}

export type ModuleCreateCompany = {
  name: string
  phone: string
  email: string
  address: string | null
  city: string | null
  state: string | null
  zip: string | null
  country: string | null
  logo_url: string | null
  currency_code: string
  spending_limit_reset_frequency: ModuleCompanySpendingLimitResetFrequency | null
  status?: CompanyStatus
  business_type?: BusinessType | null
  inquiry_types?: InquiryType[] | null
  website_or_social?: string | null
  expected_monthly_volume?: string | null
  us_ein?: string | null
  ca_gst_hst_number?: string | null
  resale_certificate_file_id?: string | null
  tax_exempt?: boolean
  approved_at?: Date | null
  approved_by?: string | null
  notes?: string | null
}

export interface ModuleUpdateCompany extends Partial<ModuleCompany> {
  id: string
}

export type ModuleDeleteCompany = {
  id: string
}

/* Entity: Employee */

export interface ModuleEmployee {
  id: string
  spending_limit: number
  is_admin: boolean
  company_id: string
  created_at: Date
  updated_at: Date
  customer: CustomerDTO
  company: ModuleCompany
}

export type ModuleCreateEmployee = {
  customer_id: string
  spending_limit: number
  is_admin: boolean
  company_id: string
}

export interface ModuleUpdateEmployee extends Partial<ModuleEmployee> {
  id: string
}

export type ModuleDeleteEmployee = {
  id: string
}
