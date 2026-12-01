import { ArrowUpRightMini } from "@medusajs/icons"
import { Text } from "@medusajs/ui"
import { getTranslations } from "next-intl/server"
import Link from "next/link"

export default async function NotFound() {
  const t = await getTranslations("NotFound")

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative flex flex-col gap-4 items-center justify-center min-h-[calc(100vh-64px)]"
    >
      <h1 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">{t("title")}</h1>
      <p className="text-small-regular text-ui-fg-base">{t("description")}</p>
      <Link className="flex gap-x-1 items-center group" href="/">
        <Text className="text-ui-fg-interactive">{t("home")}</Text>
        <ArrowUpRightMini
          className="group-hover:rotate-45 ease-in-out duration-150"
          color="var(--fg-interactive)"
        />
      </Link>
    </main>
  )
}
