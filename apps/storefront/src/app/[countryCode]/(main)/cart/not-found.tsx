import { Metadata } from "next"

import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = {
  title: "404",
  description: "Something went wrong",
}

export default function NotFound() {
  return (
    <div className="bg-paper">
      <div className="content-container flex flex-col gap-5 items-start justify-center min-h-[calc(100vh-120px)] max-w-xl py-16">
        <Eyebrow>404</Eyebrow>
        <h1 className="display text-storefront-section small:text-storefront-display">
          Page not found
        </h1>
        <p className="font-sans text-base leading-relaxed text-ink-soft">
          The cart you tried to access does not exist. Clear your cookies and
          try again.
        </p>
        <LocalizedClientLink href="/" className="btn-ink">
          Go to frontpage
        </LocalizedClientLink>
      </div>
    </div>
  )
}
