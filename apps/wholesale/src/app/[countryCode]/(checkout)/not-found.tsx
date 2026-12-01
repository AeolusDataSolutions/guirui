import InteractiveLink from "@/modules/common/components/interactive-link"
import { getTranslations } from "next-intl/server"

export default async function NotFound() {
  const t = await getTranslations("NotFound")

  return (
    <div className="flex flex-col gap-4 items-center justify-center min-h-[calc(100vh-64px)]">
      <h1 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">{t("title")}</h1>
      <p className="text-small-regular text-ui-fg-base">{t("description")}</p>
      <InteractiveLink href="/">{t("home")}</InteractiveLink>
    </div>
  )
}
