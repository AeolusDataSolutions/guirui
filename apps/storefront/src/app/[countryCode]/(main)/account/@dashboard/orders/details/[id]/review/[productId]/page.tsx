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
      <div className="pb-5 border-b border-mist flex flex-col gap-3">
        <Eyebrow>Order #{order.display_id}</Eyebrow>
        <h1 className="editorial-heading text-3xl small:text-4xl">
          Review {productTitle}
        </h1>
        <LocalizedClientLink
          href={`/account/orders/details/${order.id}`}
          className="font-mono text-xs uppercase tracking-label text-ink-soft hover:text-ink underline underline-offset-4 w-fit transition-colors"
        >
          Back to order
        </LocalizedClientLink>
      </div>
      <div className="bg-paper-light border border-mist p-6 small:p-8">
        <ReviewForm
          orderId={order.id}
          productId={productId}
          productTitle={productTitle}
        />
      </div>
    </div>
  )
}
