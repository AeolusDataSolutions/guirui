"use client"

import { features } from "@/lib/features"
import { useTranslations } from "next-intl"
import { useSession } from "@/lib/context/session-context"
import AccountButton from "@/modules/account/components/account-button"
import CartButton from "@/modules/cart/components/cart-button"
import FilePlus from "@/modules/common/icons/file-plus"
import { RequestQuoteConfirmation } from "@/modules/quotes/components/request-quote-confirmation"
import { RequestQuotePrompt } from "@/modules/quotes/components/request-quote-prompt"

const QuoteButton = ({ label }: { label: string }) => (
  <button className="flex gap-1.5 items-center rounded-2xl bg-none shadow-none border-none hover:bg-neutral-100 px-2 py-1">
    <FilePlus />
    <span className="hidden small:inline-block">{label}</span>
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
