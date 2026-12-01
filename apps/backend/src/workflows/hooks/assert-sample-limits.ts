import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { isSampleProduct, sampleProblem } from "../../utils/wholesale-samples"

type Line = { variant_id?: string | null; quantity: number }

/**
 * Sample variants on orders placed by anyone at the customer's business. Orders
 * that were canceled don't count, so their samples can be ordered again.
 */
export async function orderedSampleVariantIds(
  container: MedusaContainer,
  customerId: string,
): Promise<Set<string>> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "employee.company.employees.customer.id"],
    filters: { id: customerId },
  })
  const colleagues = (customer?.employee?.company?.employees ?? []).flatMap(
    (employee) => (employee?.customer?.id ? [employee.customer.id] : []),
  )

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "status", "items.variant_id", "items.product.metadata"],
    filters: { customer_id: [...new Set([customerId, ...colleagues])] },
  })

  return new Set(
    orders
      .filter(({ status }) => status !== "canceled")
      .flatMap(({ items }) => items ?? [])
      .flatMap((item) =>
        item?.variant_id && isSampleProduct(item.product)
          ? [item.variant_id]
          : [],
      ),
  )
}

/** Refuses cart lines that would give a business more free samples than allowed. */
export async function assertSampleLimits(
  container: MedusaContainer,
  customerId: string | null | undefined,
  lines: readonly Line[],
): Promise<void> {
  const variantIds = [
    ...new Set(lines.flatMap(({ variant_id }) => (variant_id ? [variant_id] : []))),
  ]
  if (!variantIds.length) {
    return
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product.metadata"],
    filters: { id: variantIds },
  })
  const sampleIds = new Set(
    variants
      .filter(({ product }) => isSampleProduct(product))
      .map(({ id }) => id),
  )
  const samples = lines.flatMap(({ variant_id, quantity }) =>
    variant_id && sampleIds.has(variant_id)
      ? [{ variant_id, quantity: Number(quantity) }]
      : [],
  )
  if (!samples.length) {
    return
  }

  const problem = sampleProblem(
    samples,
    customerId
      ? await orderedSampleVariantIds(container, customerId)
      : new Set(),
  )
  if (problem) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, problem)
  }
}
