import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"

const MACHINE_MILLED_PREFIX = /^Machine-milled to\s+/i

/**
 * Release 2026-12-14: strips the "Machine-milled to " prefix from product
 * `metadata.milling` values so only the particle size (e.g. "10–15 µm") stays.
 */
export default async function releaseMillingParticleSize({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "metadata"],
  })

  const updates: { id: string; metadata: Record<string, unknown> }[] = []

  for (const product of products) {
    const metadata = (product.metadata ?? null) as Record<string, unknown> | null
    const milling = metadata?.milling
    if (typeof milling !== "string" || !MACHINE_MILLED_PREFIX.test(milling)) {
      continue
    }

    const nextMilling = milling.replace(MACHINE_MILLED_PREFIX, "")
    updates.push({
      id: product.id,
      metadata: {
        ...metadata,
        milling: nextMilling,
      },
    })
  }

  if (updates.length > 0) {
    await updateProductsWorkflow(container).run({
      input: { products: updates },
    })
  }

  logger.info(
    `[release-2026-12-14-milling-particle-size] Updated ${updates.length} product(s).`
  )
}
