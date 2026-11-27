import { useTranslations } from "next-intl"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import User from "@/modules/common/icons/user"
import { B2BCustomer } from "@/types/global"

export default function AccountButton({
  customer,
}: {
  customer: B2BCustomer | null
}) {
  const t = useTranslations("Layout")
  return (
    <LocalizedClientLink
      className="flex items-center gap-1.5 rounded-2xl px-2 py-1 hover:bg-neutral-100 hover:text-ui-fg-base"
      href="/account"
      aria-label={t(customer ? "account" : "logIn")}
    >
      <User />
      <span className="hidden small:inline-block">
        {customer?.first_name || t(customer ? "account" : "logIn")}
      </span>
    </LocalizedClientLink>
  )
}
