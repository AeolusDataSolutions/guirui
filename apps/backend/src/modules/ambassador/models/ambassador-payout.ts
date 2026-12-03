import { model } from "@medusajs/framework/utils"

/**
 * A payout the team made to an ambassador. The report subtracts these from
 * the commission earned, so a balance below the minimum rolls over.
 */
const AmbassadorPayout = model.define("ambassador_payout", {
  id: model.id({ prefix: "ambpay" }).primaryKey(),
  ambassador_id: model.text().index(),
  // The monthly run the payout belongs to, as YYYY-MM.
  period: model.text(),
  amount: model.bigNumber(),
  currency_code: model.text(),
  paid_at: model.dateTime(),
  reference: model.text().nullable(),
})

export default AmbassadorPayout
