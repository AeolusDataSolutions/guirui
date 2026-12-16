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
    <section
      className="flex flex-col gap-4 border border-mist bg-paper-deep/50 px-5 py-4 small:flex-row small:items-center small:justify-between"
      data-testid="review-links"
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-serif text-lg leading-snug text-ink">
          How did it taste?
        </h2>
        <p className="font-sans text-xs text-ink-soft">
          Share your notes — we review each submission before publishing.
        </p>
      </div>
      <ul className="flex flex-wrap items-center gap-2.5">
        {links.map((link) => (
          <li key={link.productId} className="font-sans text-xs">
            {link.reviewed || !link.href ? (
              <span
                className="inline-flex items-center gap-1.5 border border-mist bg-paper px-3 py-1.5 text-ink-muted"
                data-testid="review-link-reviewed"
              >
                Reviewed: {link.title}
              </span>
            ) : (
              <LocalizedClientLink
                href={link.href}
                className="btn-secondary inline-flex items-center py-2 px-3.5 text-xs"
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
