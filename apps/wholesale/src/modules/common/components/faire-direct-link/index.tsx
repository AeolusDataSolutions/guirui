import { faireDirectUrl } from "@/lib/util/faire-direct"
import { getTranslations } from "next-intl/server"

export default async function FaireDirectLink({
  className,
}: {
  className?: string
}) {
  const href = faireDirectUrl(process.env.NEXT_PUBLIC_FAIRE_DIRECT_URL)

  if (!href) {
    return null
  }

  const t = await getTranslations("Layout")
  return (
    <a href={href} rel="noopener noreferrer" className={className}>
      {t("faire")}
    </a>
  )
}
