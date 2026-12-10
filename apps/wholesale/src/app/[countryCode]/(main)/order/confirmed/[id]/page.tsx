import { retrieveOrder } from "@/lib/data/orders"
import OrderCompletedTemplate from "@/modules/order/templates/order-completed-template"
import { B2BOrder } from "@/types/global"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ standing_order?: string | string[] }>
}

export const metadata: Metadata = {
  title: "Order confirmed",
  description: "You purchase was successful",
}

export default async function OrderConfirmedPage(props: Props) {
  const params = await props.params
  const { standing_order } = await props.searchParams
  const order = (await retrieveOrder(params.id).catch(() => null)) as B2BOrder

  if (!order) {
    return notFound()
  }

  return (
    <OrderCompletedTemplate
      order={order}
      waitForStandingOrder={standing_order === "pending"}
    />
  )
}
