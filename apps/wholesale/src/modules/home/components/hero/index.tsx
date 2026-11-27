import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { Heading } from "@medusajs/ui"
import { getTranslations } from "next-intl/server"

export default async function Hero() {
  const t = await getTranslations()

  return (
    <section className="flex flex-col items-center gap-6 bg-neutral-100 px-4 py-20 text-center">
      <Heading level="h1" className="text-4xl font-medium">
        {t("Layout.brand")}
      </Heading>
      <LocalizedClientLink
        href="/store"
        className="text-ui-fg-interactive hover:underline"
      >
        {t("Home.shop")}
      </LocalizedClientLink>
    </section>
  )
}
