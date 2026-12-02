import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const EmptyCartMessage = () => {
  return (
    <div
      className="flex flex-col justify-center items-start"
      data-testid="empty-cart-message"
    >
      <div className="max-w-2xl w-full flex flex-col items-start">
        <Eyebrow>Shopping Bag</Eyebrow>
        <h1 className="display mt-3 text-storefront-section small:text-storefront-display">Cart</h1>
        <p className="font-sans text-base leading-relaxed text-ink-soft mt-4 mb-8 max-w-[32rem]">
          You don&apos;t have anything in your cart. Let&apos;s change that, use
          the link below to start browsing our products.
        </p>
        <LocalizedClientLink href="/#lineup" className="btn-ink">
          Explore products
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default EmptyCartMessage
