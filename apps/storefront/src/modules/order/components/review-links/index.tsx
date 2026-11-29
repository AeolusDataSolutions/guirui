import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export type ReviewLinkItem = {
  productId: string
  title: string
  /** Review link. Null when the product is already reviewed and no link is needed. */
  href: string | null
  /** True when this order's review for the product is already in. */
  reviewed?: boolean
}

/**
 * "Write a review" links, one per distinct product. Hidden until something in
 * the order has shipped, so reviews are asked for once the product has arrived.
 */
const ReviewLinks = ({
  enabled,
  links,
}: {
  enabled: boolean
  links: ReviewLinkItem[]
}) => {
  if (!enabled || !links.length) {
    return null
  }

  return (
    <section className="flex flex-col gap-y-3" data-testid="review-links">
      <Eyebrow>Reviews</Eyebrow>
      <h2 className="editorial-heading text-2xl">How did it taste?</h2>
      <p className="font-sans text-sm text-ink-soft leading-relaxed">
        Tell other tea drinkers what you think. We check each review before it
        is published.
      </p>
      <ul className="flex flex-col gap-y-2">
        {links.map((link) => (
          <li key={link.productId} className="font-sans text-sm">
            {link.reviewed || !link.href ? (
              <span
                className="font-mono text-xs text-matcha-dark bg-matcha-pale border border-matcha/30 px-2.5 py-1 inline-block"
                data-testid="review-link-reviewed"
              >
                Reviewed: {link.title}
              </span>
            ) : (
              <LocalizedClientLink
                href={link.href}
                className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
                data-testid="review-link"
              >
                Write a review for {link.title}
              </LocalizedClientLink>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ReviewLinks
