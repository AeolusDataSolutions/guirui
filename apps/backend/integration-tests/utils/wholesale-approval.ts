import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  applyForWholesale,
  registerBuyer,
  type WholesaleWorld,
} from "./wholesale-world"

type Config = { headers: Record<string, string> }

export type Applicant = {
  customerId: string
  companyId: string
  token: string
  email: string
  /** Wholesale key plus the buyer's bearer token. */
  headers: Config
}

/** Registers a buyer through the wholesale key and submits an application. */
export async function createApplicant({
  api,
  world,
  email,
}: {
  api: any
  world: WholesaleWorld
  email: string
}): Promise<Applicant> {
  const { customerId, token } = await registerBuyer({
    api,
    headers: world.wholesale.headers,
    email,
  })
  const res = await applyForWholesale({
    api,
    headers: world.wholesale.headers,
    token,
    email,
  })
  return {
    customerId,
    companyId: res.data.company.id,
    token,
    email,
    headers: {
      headers: {
        ...world.wholesale.headers.headers,
        Authorization: `Bearer ${token}`,
      },
    },
  }
}

/** Group ids the customer currently belongs to. */
export async function groupIdsOf(
  container: MedusaContainer,
  customerId: string,
): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "groups.id"],
    filters: { id: customerId },
  })
  return (customer?.groups ?? []).map((group) => group!.id)
}
