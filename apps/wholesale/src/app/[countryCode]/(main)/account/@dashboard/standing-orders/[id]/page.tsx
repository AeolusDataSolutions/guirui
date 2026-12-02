import {
  listAddableVariants,
  retrieveStandingOrder,
} from "@/lib/data/standing-orders"
import {
  standingOrdersEnabled,
  todayInLosAngeles,
} from "@/lib/util/standing-order"
import StandingOrderDetail from "@/modules/standing-orders/components/detail"
import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("StandingOrder.account")
  return { title: t("detailTitle") }
}

export default async function StandingOrderPage({ params }: Props) {
  const { id } = await params
  const order = await retrieveStandingOrder(id)

  if (!order) {
    notFound()
  }

  const catalog = await listAddableVariants(order.region_id)

  return (
    <StandingOrderDetail
      order={order}
      catalog={catalog}
      today={todayInLosAngeles()}
      enabled={standingOrdersEnabled()}
    />
  )
}
