"use client"

import type { ComponentProps } from "react"
import { features } from "@/lib/features"
import { useTranslations } from "next-intl"
import { useSession } from "@/lib/context/session-context"
import AccountButton from "@/modules/account/components/account-button"
import CartButton from "@/modules/cart/components/cart-button"
import FilePlus from "@/modules/common/icons/file-plus"
import { RequestQuoteConfirmation } from "@/modules/quotes/components/request-quote-confirmation"
import { RequestQuotePrompt } from "@/modules/quotes/components/request-quote-prompt"

const QuoteButton = ({ label, ...props }: ComponentProps<"button"> & { label: string }) => (
  <button {...props} type="button" className="nav-icon" aria-label={label} title={label}>
    <FilePlus aria-hidden="true" />
  </button>
)

export default function NavSessionActions() {
  const t = useTranslations("Layout")
  const { customer, cart } = useSession()

  return (
    <>
      {features.quotes &&
        (customer && cart?.items && cart.items.length > 0 ? (
          <RequestQuoteConfirmation>
            <QuoteButton label={t("quote")} />
          </RequestQuoteConfirmation>
        ) : (
          <RequestQuotePrompt>
            <QuoteButton label={t("quote")} />
          </RequestQuotePrompt>
        ))}

      <AccountButton customer={customer} />

      <CartButton />
    </>
  )
}
