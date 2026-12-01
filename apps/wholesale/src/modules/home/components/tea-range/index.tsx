import { listRange } from "@/lib/data/range"
import { canSeeCatalog } from "@/lib/util/catalog-access"
import type { CompanyAccess } from "@/lib/util/company-status"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import FaireDirectLink from "@/modules/common/components/faire-direct-link"
import CatalogActions from "@/modules/home/components/catalog-actions"
import Thumbnail from "@/modules/products/components/thumbnail"
import { getTranslations } from "next-intl/server"

export default async function TeaRange({ access }: { access: CompanyAccess }) {
  const [{ range, has_samples }, t] = await Promise.all([listRange(), getTranslations("Home")])
  if (!range.length) return null

  const linked = canSeeCatalog(access)

  return (
    <section
      aria-labelledby="tea-range"
      className="content-container space-y-8 pb-16 small:space-y-10 small:pb-24"
    >
      <h2 id="tea-range" className="editorial-heading">
        {t("rangeTitle")}
      </h2>
      <ul
        className="grid grid-cols-2 gap-x-4 gap-y-10 small:grid-cols-3 small:gap-x-6"
        data-testid="tea-range"
      >
        {range.map(({ title, handle, use, summary, image }) => (
          <li key={handle} className="space-y-3">
            <Thumbnail thumbnail={image} size="square" type="full" />
            <div className="space-y-1">
              <h3 className="font-serif text-storefront-card tracking-[-0.02em] small:text-storefront-card-lg">
                {linked ? (
                  <LocalizedClientLink
                    href={`/products/${handle}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {title}
                  </LocalizedClientLink>
                ) : (
                  title
                )}
              </h3>
              {use && (
                <p className="text-storefront-small text-ink-muted">{use}</p>
              )}
              {summary && <p className="max-w-prose text-sm">{summary}</p>}
            </div>
          </li>
        ))}
      </ul>
      {!linked && (
        <div className="space-y-4 border-t border-mist pt-8">
          <p className="max-w-prose text-ink-soft">
            {t("rangeNote")} {has_samples && t("samplesNote")}
          </p>
          <div className="flex flex-wrap gap-3">
            <CatalogActions access={access} />
          </div>
          <FaireDirectLink className="max-w-prose" />
        </div>
      )}
    </section>
  )
}
