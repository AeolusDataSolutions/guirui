export const PARTNERSHIP_TYPES = [
  "cafe-feature",
  "tasting-popup",
  "sampling",
  "collaboration",
  "corporate-gifting",
  "creator",
  "other",
] as const
export type PartnershipType = (typeof PARTNERSHIP_TYPES)[number]

export const PARTNERSHIP_COUNTRIES = ["US", "CA", "Other"] as const
export type PartnershipCountry = (typeof PARTNERSHIP_COUNTRIES)[number]

export const PARTNERSHIP_AUDIENCE_REACHES = [
  "under-1k",
  "1k-10k",
  "10k-50k",
  "over-50k",
  "not-sure",
] as const
export type PartnershipAudienceReach = (typeof PARTNERSHIP_AUDIENCE_REACHES)[number]

export const PARTNERSHIP_INQUIRY_STATUSES = ["new", "contacted", "declined"] as const
export type PartnershipInquiryStatus = (typeof PARTNERSHIP_INQUIRY_STATUSES)[number]
