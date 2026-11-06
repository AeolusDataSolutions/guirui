import { retrieveOrder } from "@lib/data/orders"
import { Eyebrow } from "@modules/common/components/label"
import ReviewForm from "@modules/reviews/components/review-form"
import { Metadata } from "next"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ id: string; productId: string }>
}

export const metadata: Metadata = {
  title: "Leave a review | Guirui Matcha",
  robots: { index: false, follow: false },
}

export default async function AccountReviewPage(props: Props) {
  const { id, productId } = await props.params
  const order = await retrieveOrder(id).catch(() => null)

  if (!order) {
    notFound()
  }

  const item = order.items?.find((i) => i.product_id === productId)

  if (!item) {
    notFound()
  }

  const productTitle = item.product_title ?? "your product"

  return (
    <div className="flex flex-col gap-8 max-w-2xl w-full">
      <div className="flex flex-col gap-3">
        <Eyebrow>Order #{order.display_id}</Eyebrow>
        <h1 className="display text-4xl small:text-5xl text-ink">
          Review {productTitle}
        </h1>
        <LocalizedClientLink
          href={`/account/orders/details/${order.id}`}
          className="font-mono text-xs uppercase tracking-label underline"
        >
          Back to order
        </LocalizedClientLink>
      </div>
      <ReviewForm
        orderId={order.id}
        productId={productId}
        productTitle={productTitle}
      />
    </div>
  )
}
