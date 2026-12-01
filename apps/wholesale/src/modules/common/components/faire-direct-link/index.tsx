import { countryCodeHeader } from "@/i18n/locales"
import { faireDirectUrlFor } from "@/lib/util/faire-direct"
import { getTranslations } from "next-intl/server"
import { headers } from "next/headers"

/** Sends buyers who want to pay later to Faire; this site takes payment upfront. */
export default async function FaireDirectLink({
  className = "",
}: {
  className?: string
}) {
  const countryCode = (await headers()).get(countryCodeHeader)
  const href = faireDirectUrlFor(countryCode, {
    us: process.env.NEXT_PUBLIC_FAIRE_DIRECT_URL,
    ca: process.env.NEXT_PUBLIC_FAIRE_DIRECT_URL_CA,
  })

  if (!href) {
    return null
  }

  const t = await getTranslations("Layout")
  return (
    <p className={`text-sm text-ink-soft ${className}`} data-testid="faire-link">
      {t.rich("faire", {
        link: (chunks) => (
          <a
            href={href}
            rel="noopener noreferrer"
            className="underline underline-offset-4 hover:text-matcha"
          >
            {chunks}
          </a>
        ),
      })}
    </p>
  )
}
