import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** Replaces the checkout form when a subscription cart cannot be checked out. */
export default function SubscriptionBlocked({ message }: { message: string }) {
  return (
    <div
      className="flex flex-col gap-y-4 bg-paper-deep p-6 h-fit"
      data-testid="subscription-blocked"
    >
      <h2 className="editorial-heading text-ink text-storefront-mobile-heading small:text-storefront-section">
        This subscription cannot be checked out yet
      </h2>
      <p className="font-sans text-sm leading-relaxed text-ember" role="alert">
        {message}
      </p>
      <LocalizedClientLink
        href="/cart"
        className="btn-secondary min-h-[44px] w-fit"
      >
        Back to cart
      </LocalizedClientLink>
    </div>
  )
}
