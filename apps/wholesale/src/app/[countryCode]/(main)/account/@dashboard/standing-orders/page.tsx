import { listStandingOrders, retrieveStandingOrder } from "@/lib/data/standing-orders"
import StandingOrderList from "@/modules/standing-orders/components/list"
import type { StandingOrder } from "@/types/standing-order"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("StandingOrder.account")
  return { title: t("title"), description: t("intro") }
}

/** The list answers no runs, so each live order is read again for the total it was told. */
async function withRuns(order: StandingOrder): Promise<StandingOrder> {
  if (order.status === "canceled") return order
  return (await retrieveStandingOrder(order.id).catch(() => null)) ?? order
}

export default async function StandingOrdersPage() {
  const orders = await listStandingOrders().catch(() => null)
  const detailed = orders ? await Promise.all(orders.map(withRuns)) : []

  return <StandingOrderList orders={detailed} loadFailed={orders === null} />
}
