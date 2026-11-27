import { useTranslations } from "next-intl"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"

const StoreBreadcrumbItem = ({
  title,
  handle,
}: {
  title: string
  handle?: string
}) => {
  return (
    <li className="text-neutral-500">
      <LocalizedClientLink
        className="hover:text-neutral-900"
        href={handle ? `${handle}` : "/store"}
      >
        {title}
      </LocalizedClientLink>
    </li>
  )
}

const StoreBreadcrumb = () => {
  const t = useTranslations()
  return (
    <ul className="flex items-center gap-x-3 text-sm">
      <StoreBreadcrumbItem title={t("Layout.products")} key="base" />
      <span className="text-neutral-500">{">"}</span>
      <StoreBreadcrumbItem title={t("Store.allProducts")} handle="/store" />
    </ul>
  )
}

export default StoreBreadcrumb
