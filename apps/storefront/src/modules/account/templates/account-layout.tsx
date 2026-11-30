import React from "react"

import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import AccountNav from "../components/account-nav"
import { HttpTypes } from "@medusajs/types"

interface AccountLayoutProps {
  customer: HttpTypes.StoreCustomer | null
  children: React.ReactNode
}

const AccountLayout: React.FC<AccountLayoutProps> = ({
  customer,
  children,
}) => {
  return (
    <div className="bg-paper flex-1 py-12 small:py-16" data-testid="account-page">
      <div className="content-container max-w-6xl mx-auto flex flex-col">
        {customer ? (
          <div className="grid grid-cols-1 small:grid-cols-[240px_1fr] gap-8 small:gap-16">
            <div>
              <AccountNav customer={customer} />
            </div>
            <div className="flex-1 min-w-0">{children}</div>
          </div>
        ) : (
          <div className="py-6 small:py-12 flex justify-center">{children}</div>
        )}
        <div className="flex flex-col small:flex-row small:items-end justify-between border-t border-mist mt-16 pt-10 small:mt-24 small:pt-12 gap-6">
          <div>
            <Eyebrow>Support</Eyebrow>
            <h2 className="editorial-heading mt-1 mb-2 text-storefront-mobile-heading">
              Got questions?
            </h2>
            <p className="font-sans text-sm text-ink-soft max-w-md">
              You can find frequently asked questions and answers on our
              customer service page.
            </p>
          </div>
          <div>
            <LocalizedClientLink
              href="/contact"
              className="btn-secondary whitespace-nowrap"
            >
              Customer service
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AccountLayout
