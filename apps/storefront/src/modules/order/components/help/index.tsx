import LocalizedClientLink from "@modules/common/components/localized-client-link"
import React from "react"

const Help = () => {
  return (
    <div className="pt-4 border-t border-mist">
      <h2 className="editorial-heading mb-3 text-storefront-mobile-heading">Need help?</h2>
      <div className="font-sans text-sm text-ink-soft">
        <ul className="gap-y-2 flex flex-col">
          <li>
            <LocalizedClientLink
              href="/contact"
              className="underline underline-offset-4 hover:text-matcha transition-colors"
            >
              Contact
            </LocalizedClientLink>
          </li>
          <li>
            <LocalizedClientLink
              href="/policies/returns"
              className="underline underline-offset-4 hover:text-matcha transition-colors"
            >
              Returns: The Guirui Promise
            </LocalizedClientLink>
          </li>
        </ul>
      </div>
    </div>
  )
}

export default Help
