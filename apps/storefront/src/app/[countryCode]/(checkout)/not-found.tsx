import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow } from "@modules/common/components/label"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "404",
  description: "Something went wrong",
}

export default async function NotFound() {
  return (
    <div className="content-container flex flex-col gap-5 items-start justify-center min-h-[calc(100vh-64px)] max-w-xl py-16">
      <Eyebrow>404</Eyebrow>
      <h1 className="display text-ink text-storefront-section small:text-storefront-display">
        Page not found
      </h1>
      <p className="font-sans text-base leading-relaxed text-ink-soft">
        The page you tried to access does not exist.
      </p>
      <LocalizedClientLink href="/" className="btn-ink min-h-[44px]">
        Go to frontpage
      </LocalizedClientLink>
    </div>
  )
}
