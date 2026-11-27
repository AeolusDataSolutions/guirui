import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ChevronDown from "@modules/common/icons/chevron-down"
import { brand } from "@lib/brand"
import { Metadata } from "next"

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="w-full bg-paper relative min-h-screen text-ink">
      <header className="h-16 bg-paper border-b border-mist">
        <nav
          aria-label="Checkout"
          className="flex h-full items-center content-container justify-between gap-4"
        >
          <LocalizedClientLink
            href="/cart"
            className="font-mono text-xs uppercase tracking-label text-ink-soft hover:text-ink flex items-center gap-x-2 flex-1 basis-0 min-h-[44px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha"
            data-testid="back-to-cart-link"
          >
            <ChevronDown className="rotate-90 shrink-0" size={16} />
            <span className="hidden small:inline">Back to shopping cart</span>
            <span className="inline small:hidden">Back</span>
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/"
            className="display text-2xl xsmall:text-3xl text-ink inline-flex items-center min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha"
            data-testid="store-link"
            aria-label={`${brand.name} home`}
          >
            {brand.wordmark}
          </LocalizedClientLink>
          <div className="flex-1 basis-0" />
        </nav>
      </header>
      <div className="relative" data-testid="checkout-container">
        {children}
      </div>
    </div>
  )
}
