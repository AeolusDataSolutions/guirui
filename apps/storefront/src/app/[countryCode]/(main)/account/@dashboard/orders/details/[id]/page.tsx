import { formatOrderNumber } from "@lib/util/order-number"
import { retrieveOrder } from "@lib/data/orders"
import { retrieveOrderPostPurchase } from "@lib/data/post-purchase"
import { retrieveReturnShippingOption } from "@lib/data/returns"
import OrderDetailsTemplate from "@modules/order/templates/order-details-template"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const order = await retrieveOrder(params.id).catch(() => null)

  if (!order) {
    notFound()
  }

  return {
    title: `Order ${formatOrderNumber(order)}`,
    description: `View your order`,
  }
}

export default async function OrderDetailPage(props: Props) {
  const params = await props.params
  const [order, returnShippingOptionId, postPurchase] = await Promise.all([
    retrieveOrder(params.id).catch(() => null),
    retrieveReturnShippingOption(),
    retrieveOrderPostPurchase(params.id),
  ])

  if (!order) {
    notFound()
  }

  return (
    <OrderDetailsTemplate
      order={order}
      returnShippingOptionId={returnShippingOptionId}
      fulfillments={postPurchase?.fulfillments ?? null}
    />
  )
}
