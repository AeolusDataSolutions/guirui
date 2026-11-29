import { resolveReviewLink, type ReviewLinkFailure } from "@lib/data/reviews"
import { supportEmail } from "@lib/policies"
import ReviewForm from "@modules/reviews/components/review-form"
import { Eyebrow } from "@modules/common/components/label"
import { Metadata } from "next"
import Image from "next/image"

type Props = {
  params: Promise<{ countryCode: string; token: string }>
  searchParams: Promise<{ rating?: string }>
}

export const metadata: Metadata = {
  title: "Leave a review | Guirui Matcha",
  robots: { index: false, follow: false },
}

/** Only whole ratings from 1 to 5 prefill the form. Anything else is ignored. */
const parsePrefilledRating = (raw?: string): number | undefined => {
  if (!raw || !/^[1-5]$/.test(raw)) return undefined
  return Number(raw)
}

const FAILURE_COPY: Record<
  ReviewLinkFailure,
  { heading: string; body: string }
> = {
  expired: {
    heading: "This link has expired.",
    body: `Review links stay open for a while after your order ships. Email ${supportEmail} and we will send you a fresh one.`,
  },
  invalid: {
    heading: "We could not open this review link.",
    body: `The link is not valid. Check that you opened the full link from your email, or email ${supportEmail} with your order number and we will help.`,
  },
  unavailable: {
    heading: "We could not open this review right now.",
    body: `Something went wrong on our side. Please try again in a few minutes, or email ${supportEmail} if it keeps happening.`,
  },
}

export default async function ReviewPage(props: Props) {
  const { token } = await props.params
  const { rating } = await props.searchParams
  const result = await resolveReviewLink(token)

  if (!result.ok) {
    const copy = FAILURE_COPY[result.reason]
    return (
      <div className="bg-paper py-16 small:py-24">
        <div className="content-container">
          <div
            className="bg-paper-light border border-mist p-7 small:p-10 max-w-2xl flex flex-col gap-5"
            data-testid={`review-link-${result.reason}`}
          >
            <Eyebrow>Review</Eyebrow>
            <h1 className="editorial-heading text-3xl small:text-4xl">
              {copy.heading}
            </h1>
            <p className="font-sans text-sm leading-relaxed text-ink-soft">
              {copy.body}
            </p>
          </div>
        </div>
      </div>
    )
  }

  const { productId, order } = result.link
  const item = order.items.find((i) => i.product_id === productId)

  if (!item) {
    return (
      <div className="bg-paper py-16 small:py-24">
        <div className="content-container">
          <div className="bg-paper-light border border-mist p-7 small:p-10 max-w-2xl flex flex-col gap-5">
            <Eyebrow>Review</Eyebrow>
            <h1 className="editorial-heading text-3xl small:text-4xl">
              We could not find that product.
            </h1>
            <p className="font-sans text-sm leading-relaxed text-ink-soft">
              This product is not part of the order in this link. Email{" "}
              <a
                href={`mailto:${supportEmail}`}
                className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
              >
                {supportEmail}
              </a>{" "}
              if you think this is a mistake.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const productTitle = item.product_title ?? "your product"
  const alreadyReviewed = order.reviewed_product_ids.includes(productId)

  return (
    <div className="bg-paper py-12 small:py-16">
      <div className="content-container grid grid-cols-1 small:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-10 small:gap-16 items-start">
        <aside className="bg-paper-light border border-mist p-6 flex flex-col gap-4">
          <Eyebrow>Order #{order.display_id}</Eyebrow>
          {item.thumbnail && (
            <Image
              src={item.thumbnail}
              alt={productTitle}
              width={240}
              height={300}
              className="w-40 h-auto border border-mist bg-paper"
            />
          )}
          <h1 className="editorial-heading text-2xl small:text-3xl">
            {productTitle}
          </h1>
        </aside>

        <div className="bg-paper-light border border-mist p-6 small:p-8 flex flex-col gap-6 max-w-2xl w-full">
          {alreadyReviewed ? (
            <div className="border border-matcha/30 p-6 bg-matcha-pale flex flex-col gap-3">
              <p className="editorial-heading text-2xl small:text-3xl">
                You&apos;ve already reviewed this.
              </p>
              <p className="font-sans text-sm leading-relaxed text-ink-soft">
                Thank you. Your review for {productTitle} is with us.
              </p>
            </div>
          ) : (
            <>
              <h2 className="editorial-heading text-2xl small:text-3xl">
                Leave a review
              </h2>
              <ReviewForm
                token={token}
                productId={productId}
                productTitle={productTitle}
                defaultRating={parsePrefilledRating(rating)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
