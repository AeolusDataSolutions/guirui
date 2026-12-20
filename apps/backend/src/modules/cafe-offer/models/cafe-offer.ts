import { model } from "@medusajs/framework/utils"

/**
 * One café's sample-box offer from outreach. The token is the last part of the
 * café's own application link (/us|ca/apply/<token>). The link prefills the
 * application form with the business details below; the email is the address
 * we wrote to and is never shown. When the café applies through the link, the
 * offer is claimed for its company; when that company is approved, it gets
 * its own one-time sample box code (promotion_code).
 */
const CafeOffer = model
  .define("cafe_offer", {
    id: model.id({ prefix: "cofr" }).primaryKey(),
    token: model.text(),
    // The café's id in the outreach CRM, so one café gets one live offer.
    external_id: model.text().nullable(),
    country: model.enum(["us", "ca"]),
    business_name: model.text(),
    address: model.text().nullable(),
    city: model.text().nullable(),
    state: model.text().nullable(),
    zip: model.text().nullable(),
    website_or_social: model.text().nullable(),
    email: model.text(),
    expires_at: model.dateTime(),
    company_id: model.text().nullable(),
    claimed_at: model.dateTime().nullable(),
    promotion_id: model.text().nullable(),
    promotion_code: model.text().nullable(),
  })
  .indexes([
    { on: ["token"], unique: true },
    { on: ["external_id"] },
    { on: ["company_id"] },
  ])

export default CafeOffer
