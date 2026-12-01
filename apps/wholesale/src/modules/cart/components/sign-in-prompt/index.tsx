import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useTranslations } from "next-intl"

export default function SignInPrompt() {
  const t = useTranslations("Price")
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-y border-mist py-4">
      <p>{t("signInToOrder")}</p>
      <LocalizedClientLink href="/account" className="btn-secondary">
        {t("signIn")}
      </LocalizedClientLink>
    </div>
  )
}
