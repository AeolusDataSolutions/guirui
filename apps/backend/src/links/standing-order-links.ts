import { Modules } from "@medusajs/framework/utils"
import { MedusaModule } from "@medusajs/framework/modules-sdk"
import { COMPANY_MODULE } from "../modules/company"
import { STANDING_ORDER_MODULE } from "../modules/standing-order"

/**
 * Read-only links over `customer_id` and `company_id` on standing orders, so no
 * link table is written. Each side can be queried from the other:
 * `standing_order.customer`, `standing_order.company`, `customer.standing_orders`
 * and `company.standing_orders`.
 */
MedusaModule.setCustomLink(() => {
  const toOwner = (serviceName: string, entity: string, foreignKey: string, alias: string) => ({
    serviceName: STANDING_ORDER_MODULE,
    relationship: {
      serviceName,
      entity,
      primaryKey: "id",
      foreignKey,
      alias,
      args: { methodSuffix: entity === "Customer" ? "Customers" : "Companies" },
    },
  })
  const toStandingOrders = (serviceName: string, entity: string, primaryKey: string) => ({
    serviceName,
    relationship: {
      serviceName: STANDING_ORDER_MODULE,
      entity: "StandingOrder",
      primaryKey,
      foreignKey: "id",
      alias: "standing_orders",
      isList: true,
      args: { methodSuffix: "StandingOrders" },
    },
  })

  return {
    isLink: true,
    isReadOnlyLink: true,
    extends: [
      toOwner(Modules.CUSTOMER, "Customer", "customer_id", "customer"),
      toOwner(COMPANY_MODULE, "Company", "company_id", "company"),
      toStandingOrders(Modules.CUSTOMER, "Customer", "customer_id"),
      toStandingOrders(COMPANY_MODULE, "Company", "company_id"),
    ],
  }
})
