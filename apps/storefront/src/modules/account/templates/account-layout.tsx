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
    <div className="bg-paper flex-1 py-8 small:py-12" data-testid="account-page">
      <div className="content-container max-w-6xl mx-auto flex flex-col">
        {customer ? (
          <div className="grid grid-cols-1 small:grid-cols-[240px_1fr] gap-8 small:gap-12 py-4 small:py-8">
            <div>
              <AccountNav customer={customer} />
            </div>
            <div className="flex-1 min-w-0">{children}</div>
          </div>
        ) : (
          <div className="py-6 small:py-12 flex justify-center">{children}</div>
        )}
        <div className="flex flex-col small:flex-row small:items-end justify-between border-t border-mist py-10 small:py-12 mt-6 gap-6">
          <div>
            <Eyebrow>Support</Eyebrow>
            <h3 className="editorial-heading text-2xl small:text-3xl mt-1 mb-2">
              Got questions?
            </h3>
            <p className="font-sans text-sm text-ink-soft max-w-md">
              You can find frequently asked questions and answers on our
              customer service page.
            </p>
          </div>
          <div>
            <LocalizedClientLink
              href="/contact"
              className="btn-outline whitespace-nowrap"
            >
              Customer Service
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AccountLayout
