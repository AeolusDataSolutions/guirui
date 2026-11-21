import { retrieveCustomer } from "@lib/data/customer"
import { retrieveOrder } from "@lib/data/orders"
import { retrieveOrderPostPurchase } from "@lib/data/post-purchase"
import OrderCompletedTemplate from "@modules/order/templates/order-completed-template"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ subscription?: string | string[] }>
}
export const metadata: Metadata = {
  title: "Order Confirmed",
  description: "Your purchase was successful",
}

export default async function OrderConfirmedPage(props: Props) {
  const params = await props.params
  const { subscription } = await props.searchParams
  const [order, customer, postPurchase] = await Promise.all([
    retrieveOrder(params.id).catch(() => null),
    retrieveCustomer().catch(() => null),
    retrieveOrderPostPurchase(params.id),
  ])

  if (!order) {
    return notFound()
  }

  return (
    <OrderCompletedTemplate
      order={order}
      guest={!customer}
      flightCreditCode={postPurchase?.flight_credit_code ?? null}
      fulfillments={postPurchase?.fulfillments ?? null}
      subscriptionId={typeof subscription === "string" ? subscription : null}
    />
  )
}
