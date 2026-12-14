import LocalizedClientLink from "@modules/common/components/localized-client-link"

const PendingCheckoutNotice = ({ count }: { count: number }) => {
  if (count < 1) {
    return null
  }

  return (
    <section
      className="flex w-full flex-col gap-3 border border-ink bg-paper p-5 small:flex-row small:items-center small:justify-between small:gap-6"
      data-testid="split-carts-notice"
      role="status"
    >
      <div className="flex flex-col gap-1">
        <p className="font-serif text-lg text-ink">
          {count === 1 ? "One more step" : `${count} more carts to check out`}
        </p>
        <p className="font-sans text-sm leading-relaxed text-ink-soft">
          Your subscription and one-time items check out separately. Finish the
          rest of your order to get everything.
        </p>
      </div>
      <LocalizedClientLink
        href="/checkout"
        className="btn-ink w-full shrink-0 small:w-fit"
        data-testid="split-carts-checkout-link"
      >
        Finish checkout
      </LocalizedClientLink>
    </section>
  )
}

export default PendingCheckoutNotice
