import { getGradeMeta, gradeCode, sortByGrade } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"

type LineupProps = {
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
}

export default function Lineup({ products, region }: LineupProps) {
  const grades = sortByGrade(products.filter((product) => getGradeMeta(product)))

  if (!grades.length) {
    return null
  }

  return (
    <section
      id="lineup"
      aria-labelledby="lineup-heading"
      className="content-container py-12 small:py-14"
      data-testid="grade-ladder"
    >
      <div className="mb-8 flex flex-col justify-between gap-4 small:mb-10 small:flex-row small:items-end">
        <div className="flex max-w-lg flex-col gap-3">
          <h2 id="lineup-heading" className="editorial-heading text-3xl small:text-5xl">
            Matcha and hojicha
          </h2>
          <p className="text-sm leading-relaxed text-ink-soft small:text-base">
            Five matcha grades for lattes, thin tea, and thick tea, plus roasted hojicha.
          </p>
        </div>
        <LocalizedClientLink
          href="/store#grade-comparison"
          className="inline-flex min-h-11 items-center gap-2 self-start text-sm text-matcha underline underline-offset-4 hover:text-matcha-dark small:self-end"
          data-testid="lineup-compare-link"
        >
          Compare grades <span aria-hidden="true">→</span>
        </LocalizedClientLink>
      </div>

      <ol className="grid grid-cols-2 gap-x-4 gap-y-10 small:grid-cols-3 small:gap-x-8 small:gap-y-14">
        {grades.map((product) => (
          <li key={product.id} data-testid={`ladder-${gradeCode(getGradeMeta(product)!.level)}`}>
            <ProductPreview product={product} region={region} />
          </li>
        ))}
      </ol>
    </section>
  )
}
