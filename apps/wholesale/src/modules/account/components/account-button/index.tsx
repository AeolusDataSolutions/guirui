import { useTranslations } from "next-intl"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { User } from "@medusajs/icons"
import { B2BCustomer } from "@/types/global"

export default function AccountButton({
  customer,
}: {
  customer: B2BCustomer | null
}) {
  const t = useTranslations("Layout")
  const label = t(customer ? "account" : "logIn")
  return (
    <LocalizedClientLink
      className="nav-icon relative"
      href="/account"
      aria-label={label}
      title={customer?.first_name || label}
    >
      <User className="size-5" aria-hidden="true" />
      {customer && (
        <span className="absolute right-2 top-2 size-1.5 rounded-full bg-current" aria-hidden="true" />
      )}
    </LocalizedClientLink>
  )
}
