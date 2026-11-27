import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** Replaces the checkout form when a subscription cart cannot be checked out. */
export default function SubscriptionBlocked({ message }: { message: string }) {
  return (
    <div
      className="flex flex-col gap-y-4 border border-mist bg-paper-light p-6 h-fit"
      data-testid="subscription-blocked"
    >
      <h2 className="editorial-heading font-serif text-2xl small:text-3xl text-ink">
        This subscription cannot be checked out yet
      </h2>
      <p className="font-sans text-sm leading-relaxed text-ember" role="alert">
        {message}
      </p>
      <LocalizedClientLink
        href="/cart"
        className="btn-outline min-h-[44px] w-fit"
      >
        Back to cart
      </LocalizedClientLink>
    </div>
  )
}
