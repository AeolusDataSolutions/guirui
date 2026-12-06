import { retrieveCustomer } from "@lib/data/customer"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Wordmark from "@modules/common/components/wordmark"
import ChevronDown from "@modules/common/icons/chevron-down"
import { PostHogIdentify } from "@modules/layout/components/cookie-notice"
import { brand } from "@lib/brand"
import { Metadata } from "next"

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const customer = await retrieveCustomer()

  return (
    <div className="w-full bg-paper relative min-h-screen text-ink">
      {customer?.id && (
        <PostHogIdentify
          person={{
            id: customer.id,
            email: customer.email || undefined,
            firstName: customer.first_name || undefined,
            lastName: customer.last_name || undefined,
          }}
        />
      )}
      <header className="h-16 bg-paper border-b border-mist">
        <nav
          aria-label="Checkout"
          className="flex h-full items-center content-container justify-between gap-4"
        >
          <LocalizedClientLink
            href="/cart"
            className="text-ink-soft hover:text-ink flex items-center gap-x-2 flex-1 basis-0 min-h-[44px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink text-storefront-small"
            data-testid="back-to-cart-link"
          >
            <ChevronDown className="rotate-90 shrink-0" size={16} />
            <span className="hidden small:inline">Back to shopping cart</span>
            <span className="inline small:hidden">Back</span>
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/"
            className="inline-flex min-h-11 items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            data-testid="store-link"
            aria-label={`${brand.name} home`}
          >
            <Wordmark className="w-24 small:w-[130px]" />
          </LocalizedClientLink>
          <div className="flex-1 basis-0" />
        </nav>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="relative"
        data-testid="checkout-container"
      >
        {children}
      </main>
    </div>
  )
}
