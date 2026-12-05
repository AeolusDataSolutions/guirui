import { canSeeCatalog } from "@/lib/util/catalog-access"
import type { CompanyAccess } from "@/lib/util/company-status"
import {
  SAMPLE_POUCH_GRAMS,
  SAMPLE_TEA_COUNT,
  SAMPLE_TOTAL_GRAMS,
  TEA_COMPARISON_ROWS,
  YIELD_EXAMPLES,
} from "@/lib/util/wholesale-guide"
import FaireDirectLink from "@/modules/common/components/faire-direct-link"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { getTranslations } from "next-intl/server"

const TERM_KEYS = [
  "markets",
  "firstAndStanding",
  "standard",
] as const

const SUMMARY_CLASS =
  "flex min-h-12 cursor-pointer list-none items-center justify-between gap-6 py-5 font-serif text-lg text-ink hover:text-matcha [&::-webkit-details-marker]:hidden"

function PlusIcon() {
  return (
    <span
      aria-hidden="true"
      className="shrink-0 font-sans text-xl leading-none text-ink-muted motion-safe:transition-transform group-open:rotate-45"
    >
      +
    </span>
  )
}

export default async function WholesaleQuestions({
  access,
}: {
  access: CompanyAccess
}) {
  const t = await getTranslations("Home")
  const linked = canSeeCatalog(access)

  return (
    <section aria-labelledby="wholesale-questions" className="border-t border-mist">
      <div className="content-container grid grid-cols-1 gap-8 py-14 small:grid-cols-[1fr_2fr] small:gap-16 small:py-20">
        <div>
          <h2 id="wholesale-questions" className="editorial-heading">
            {t("questions.heading")}
          </h2>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
            {t("questions.intro")}
          </p>
        </div>

        <div className="divide-y divide-mist border-y border-mist">
          <details className="group">
            <summary className={SUMMARY_CLASS}>
              <span>{t("questions.items.menu.q")}</span>
              <PlusIcon />
            </summary>
            <div className="space-y-4 pb-6 text-sm leading-relaxed text-ink-soft">
              <p className="max-w-prose">{t("questions.items.menu.a")}</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-mist-strong text-xs uppercase tracking-label text-ink-muted">
                      <th scope="col" className="py-2.5 pr-4 font-medium">
                        {t("guide.columns.tea")}
                      </th>
                      <th scope="col" className="py-2.5 pr-4 font-medium">
                        {t("guide.columns.grade")}
                      </th>
                      <th scope="col" className="py-2.5 pr-4 font-medium">
                        {t("guide.columns.bestFor")}
                      </th>
                      <th scope="col" className="py-2.5 pr-4 font-medium">
                        {t("guide.columns.harvest")}
                      </th>
                      <th scope="col" className="py-2.5 font-medium">
                        {t("guide.columns.milling")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {TEA_COMPARISON_ROWS.map((row) => (
                      <tr key={row.handle} className="border-b border-mist">
                        <th
                          scope="row"
                          className="py-3 pr-4 font-serif text-base font-normal text-ink"
                        >
                          {linked ? (
                            <LocalizedClientLink
                              href={`/products/${row.handle}`}
                              className="underline-offset-4 hover:underline"
                            >
                              {row.title}
                            </LocalizedClientLink>
                          ) : (
                            row.title
                          )}
                        </th>
                        <td className="py-3 pr-4 text-ink-soft">{row.grade}</td>
                        <td className="py-3 pr-4 text-ink">
                          {t(`guide.bestFor.${row.bestForKey}`)}
                        </td>
                        <td className="py-3 pr-4 text-ink-soft">
                          {t(`guide.harvest.${row.harvestKey}`)}
                        </td>
                        <td className="py-3 font-mono text-xs tabular-nums text-ink-soft">
                          {row.milling}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-storefront-small text-ink-muted">
                {t("guide.millingNote")}
              </p>
            </div>
          </details>

          <details className="group">
            <summary className={SUMMARY_CLASS}>
              <span>{t("questions.items.yield.q")}</span>
              <PlusIcon />
            </summary>
            <div className="space-y-4 pb-6 text-sm leading-relaxed text-ink-soft">
              <p className="max-w-prose">{t("questions.items.yield.a")}</p>
              <table className="w-full max-w-lg border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-mist-strong text-xs uppercase tracking-label text-ink-muted">
                    <th scope="col" className="py-2.5 pr-4 font-medium">
                      {t("yield.columns.dose")}
                    </th>
                    <th scope="col" className="py-2.5 pr-4 font-medium">
                      {t("yield.columns.use")}
                    </th>
                    <th scope="col" className="py-2.5 text-right font-medium">
                      {t("yield.columns.drinks")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {YIELD_EXAMPLES.map((row) => (
                    <tr key={row.id} className="border-b border-mist">
                      <td className="py-3 pr-4 font-mono tabular-nums text-ink">
                        {t(`yield.rows.${row.id}.dose`, { grams: row.doseGrams })}
                      </td>
                      <td className="py-3 pr-4 text-ink-soft">
                        {t(`yield.rows.${row.id}.use`)}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-ink">
                        {t(`yield.rows.${row.id}.drinks`, { count: row.drinks })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="max-w-prose">
                {t("yield.sampleNote", {
                  count: SAMPLE_TEA_COUNT,
                  pouches: SAMPLE_POUCH_GRAMS,
                  total: SAMPLE_TOTAL_GRAMS,
                })}
              </p>
            </div>
          </details>

          <details className="group">
            <summary className={SUMMARY_CLASS}>
              <span>{t("questions.items.sampleShipping.q")}</span>
              <PlusIcon />
            </summary>
            <div className="space-y-4 pb-6 text-sm leading-relaxed text-ink-soft">
              <p className="max-w-prose">
                {t("questions.items.sampleShipping.a")}
              </p>
            </div>
          </details>

          <details className="group">
            <summary className={SUMMARY_CLASS}>
              <span>{t("questions.items.shippingTerms.q")}</span>
              <PlusIcon />
            </summary>
            <div className="space-y-4 pb-6 text-sm leading-relaxed text-ink-soft">
              <dl className="divide-y divide-mist border-y border-mist">
                {TERM_KEYS.map((key) => (
                  <div key={key} className="space-y-1 py-3.5">
                    <dt className="font-medium text-ink">
                      {t(`terms.items.${key}.label`)}
                    </dt>
                    <dd>{t(`terms.items.${key}.body`)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </details>

          <details className="group">
            <summary className={SUMMARY_CLASS}>
              <span>{t("questions.items.pricing.q")}</span>
              <PlusIcon />
            </summary>
            <div className="space-y-4 pb-6 text-sm leading-relaxed text-ink-soft">
              <p className="max-w-prose">{t("questions.items.pricing.a")}</p>
              <FaireDirectLink />
            </div>
          </details>

          <details className="group">
            <summary className={SUMMARY_CLASS}>
              <span>{t("questions.items.storageReturns.q")}</span>
              <PlusIcon />
            </summary>
            <div className="space-y-4 pb-6 text-sm leading-relaxed text-ink-soft">
              <p className="max-w-prose">
                {t("questions.items.storageReturns.a")}
              </p>
            </div>
          </details>

          <details className="group">
            <summary className={SUMMARY_CLASS}>
              <span>{t("questions.items.milling.q")}</span>
              <PlusIcon />
            </summary>
            <div className="space-y-4 pb-6 text-sm leading-relaxed text-ink-soft">
              <p className="max-w-prose">{t("questions.items.milling.a")}</p>
            </div>
          </details>
        </div>
      </div>
    </section>
  )
}
