import { listStandingOrders } from "@/lib/data/standing-orders"
import StandingOrderList from "@/modules/standing-orders/components/list"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("StandingOrder.account")
  return { title: t("title"), description: t("intro") }
}

export default async function StandingOrdersPage() {
  const orders = await listStandingOrders().catch(() => null)

  return <StandingOrderList orders={orders ?? []} loadFailed={orders === null} />
}
