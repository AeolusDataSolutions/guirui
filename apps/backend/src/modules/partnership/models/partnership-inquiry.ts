import { model } from "@medusajs/framework/utils"
import {
  PARTNERSHIP_COUNTRIES,
  PARTNERSHIP_INQUIRY_STATUSES,
} from "../utils/constants"

/** A submission from the /partners page, triaged in Admin -> Partnerships. */
const PartnershipInquiry = model.define("partnership_inquiry", {
  id: model.id({ prefix: "pinq" }).primaryKey(),
  name: model.text(),
  email: model.text(),
  organization: model.text(),
  partnership_types: model.json(),
  country: model.enum([...PARTNERSHIP_COUNTRIES]),
  city: model.text().nullable(),
  website_or_social: model.text().nullable(),
  // Plain text: values such as "1k-10k" are not valid GraphQL enum names, which
  // the Medusa module schema generator needs. The store validator limits it.
  audience_reach: model.text(),
  timeline: model.text().nullable(),
  message: model.text().nullable(),
  status: model.enum([...PARTNERSHIP_INQUIRY_STATUSES]).default("new"),
})

export default PartnershipInquiry
