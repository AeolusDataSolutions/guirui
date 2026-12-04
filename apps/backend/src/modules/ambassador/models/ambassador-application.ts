import { model } from "@medusajs/framework/utils"
import { AMBASSADOR_APPLICATION_STATUSES, AMBASSADOR_COUNTRIES } from "../utils/constants"

/** An "ask to join" submission from the /ambassadors page. */
const AmbassadorApplication = model.define("ambassador_application", {
  id: model.id({ prefix: "ambapp" }).primaryKey(),
  name: model.text(),
  email: model.text(),
  country: model.enum([...AMBASSADOR_COUNTRIES]),
  where_you_share: model.text(),
  message: model.text().nullable(),
  status: model.enum([...AMBASSADOR_APPLICATION_STATUSES]).default("new"),
})

export default AmbassadorApplication
