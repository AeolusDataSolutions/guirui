import { getRegion } from "@lib/data/regions"
import { listProducts } from "@lib/data/products"
import { productsForMethod, type PrepMethod } from "@lib/preparation"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import ProductPreview from "@modules/products/components/product-preview"

/** Presentational grid of the grades that suit a method. */
export function GradesForMethodView({
  method,
  products,
  region,
}: {
  method: PrepMethod
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
}) {
  if (products.length === 0) {
    return null
  }

  return (
    <section
      aria-labelledby="grades-heading"
      className="border-b-rule border-ink"
    >
      <div className="content-container flex flex-col gap-8 py-10 small:py-14">
        <div className="flex flex-col gap-2">
          <Eyebrow>Best with</Eyebrow>
          <h2 id="grades-heading" className="display text-4xl">
            Grades for {method.name}
          </h2>
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 small:grid-cols-3">
          {products.map((product) => (
            <li key={product.id}>
              <ProductPreview product={product} region={region} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** Loads the catalog and shows the grades for a method; hides itself on any miss or error. */
export default async function GradesForMethod({
  method,
  countryCode,
}: {
  method: PrepMethod
  countryCode: string
}) {
  try {
    const region = await getRegion(countryCode)
    if (!region) {
      return null
    }

    const { response } = await listProducts({
      countryCode,
      queryParams: { limit: 50 },
    })
    const products = productsForMethod(response.products, method)

    return (
      <GradesForMethodView method={method} products={products} region={region} />
    )
  } catch {
    return null
  }
}
