import { createRequire } from "module"
import path from "path"
import order from "@medusajs/medusa/order"
import { defineLink } from "@medusajs/framework/utils"

/**
 * The add-on defines subscription -> order with `isList` on the order side
 * only: a subscription has many orders (its first order plus every renewal
 * order, which process-renewal-cycle links here), but an order has one
 * subscription. A mixed order starts several subscriptions, so both sides are
 * lists (many-to-many). Same table and columns, so existing links still work.
 */
const requireFromHere = createRequire(__filename)
const packageDirectory = path.dirname(requireFromHere.resolve("@reorderjs/reorder/package.json"))
const subscriptionModule = requireFromHere(path.join(packageDirectory, ".medusa/server/src/modules/subscription")).default

export default defineLink(
  { linkable: subscriptionModule.linkable.subscription.id, isList: true },
  { linkable: order.linkable.order.id, isList: true }
)
