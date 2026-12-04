import { model } from "@medusajs/framework/utils"
import { AMBASSADOR_COUNTRIES, AMBASSADOR_STATUSES } from "../utils/constants"

/**
 * One invited ambassador. The code is also the code of one Medusa promotion
 * (promotion_id) in the "ambassador-pilot" campaign.
 */
const Ambassador = model
  .define("ambassador", {
    id: model.id({ prefix: "amb" }).primaryKey(),
    name: model.text(),
    email: model.text(),
    country: model.enum([...AMBASSADOR_COUNTRIES]),
    code: model.text(),
    promotion_id: model.text().index(),
    // Where the payout goes. The ambassador's own email applies when null.
    payout_email: model.text().nullable(),
    status: model.enum([...AMBASSADOR_STATUSES]).default("active"),
    notes: model.text().nullable(),
  })
  .indexes([{ on: ["code"], unique: true }])

export default Ambassador
