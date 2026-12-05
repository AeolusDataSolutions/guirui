import type {
  CustomerUpdatableFields,
  IAuthModuleService,
  ICustomerModuleService,
  MedusaContainer,
} from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  createCustomerAccountWorkflow,
  setAuthAppMetadataWorkflow,
  updateCustomersWorkflow,
} from "@medusajs/medusa/core-flows"
import type { AuthIdentityDTO, ProviderIdentityDTO } from "@medusajs/framework/types"
import {
  resolveSubscriptionSignInSecret,
  subscriptionSignInEmailKey,
} from "./crypto"
import {
  resolveSubscriptionSignInLocking,
  runWithSubscriptionSignInLock,
} from "./dependencies"
import {
  escapeLikePattern,
  exactNormalizedMatches,
  normalizeEmail,
  singleExactEmailMatch,
} from "./email"
import { SubscriptionSignInRejectedError } from "./errors"

type CustomerRow = {
  id: string
  email?: string | null
  has_account?: boolean | null
}

type ProviderIdentityRow = {
  id: string
  provider: string
  entity_id: string
  auth_identity?: { id?: string | null } | null
}

type UserRow = {
  id: string
  email?: string | null
}

type CustomerEmployeeRow = {
  id: string
  employee?: { id?: string | null } | null
}

type QueryGraph = {
  graph: (input: {
    entity: string
    fields: string[]
    filters: Record<string, unknown>
  }) => Promise<{ data: unknown[] }>
}

export type SubscriptionSignInActor = {
  customerId: string
  authIdentityId: string
}

export type SubscriptionSignInEligibility = {
  authIdentity: AuthIdentityDTO
  providerIdentity: ProviderIdentityDTO
}

function queryOf(container: MedusaContainer): QueryGraph {
  return container.resolve<QueryGraph>(ContainerRegistrationKeys.QUERY)
}

/**
 * Staff and admin identities are privileged. A retail passwordless token must
 * never be issued for an address that also belongs to an admin user.
 */
async function assertNoStaffUser(
  query: QueryGraph,
  normalizedEmail: string,
): Promise<void> {
  const { data } = await query.graph({
    entity: "user",
    fields: ["id", "email"],
    filters: { email: { $ilike: escapeLikePattern(normalizedEmail) } },
  })

  if (
    singleExactEmailMatch(
      data as UserRow[],
      (user) => user.email,
      normalizedEmail,
    )
  ) {
    throw new SubscriptionSignInRejectedError()
  }
}

/**
 * Company employees use the wholesale portal. A retail sign-in token would
 * bypass that separation, so refuse and keep their existing sign-in.
 */
async function assertNotEmployee(
  query: QueryGraph,
  customerId: string,
): Promise<void> {
  const { data } = await query.graph({
    entity: "customer",
    fields: ["id", "employee.id"],
    filters: { id: customerId },
  })
  const customer = data[0] as CustomerEmployeeRow | undefined

  if (customer?.employee?.id) {
    throw new SubscriptionSignInRejectedError()
  }
}

/**
 * Only the customer actor link is allowed. Any other actor id (for example
 * user_id on a staff identity) makes the identity ineligible.
 */
export function assertPasswordlessAppMetadata(
  appMetadata: Record<string, unknown> | null | undefined,
): void {
  if (!appMetadata) {
    return
  }

  for (const [key, value] of Object.entries(appMetadata)) {
    if (key === "customer_id" || value == null) {
      continue
    }

    if (key.endsWith("_id")) {
      throw new SubscriptionSignInRejectedError()
    }
  }
}

export function assertNoEnabledMfa(factors: unknown[]): void {
  if (factors.length > 0) {
    throw new SubscriptionSignInRejectedError()
  }
}

async function assertNoMfa(
  authModule: IAuthModuleService,
  authIdentityId: string,
): Promise<void> {
  const enabledFactors = await authModule.listAuthMfa({
    auth_identity_id: authIdentityId,
    status: "enabled",
  })
  assertNoEnabledMfa(enabledFactors)
}

/**
 * A linked auth identity may coexist with a guest row created by an earlier
 * checkout, but it may never coexist with a second registered account. Guest
 * duplicates are ignored; any other registered row makes the address
 * ambiguous and fails closed.
 */
export function selectCustomerMatch(
  rows: CustomerRow[],
  email: string,
  linkedCustomerId?: string,
): CustomerRow | undefined {
  const matches = exactNormalizedMatches(
    rows,
    (customer) => customer.email,
    email,
  )

  if (!linkedCustomerId) {
    if (matches.length > 1) {
      throw new SubscriptionSignInRejectedError()
    }
    return matches[0]
  }

  const linked = matches.find((customer) => customer.id === linkedCustomerId)
  if (!linked) {
    throw new SubscriptionSignInRejectedError()
  }

  const registeredDuplicate = matches.some(
    (customer) =>
      customer.id !== linkedCustomerId && customer.has_account === true,
  )
  if (registeredDuplicate) {
    throw new SubscriptionSignInRejectedError()
  }

  return linked
}

async function findCustomer(
  container: MedusaContainer,
  normalizedEmail: string,
  linkedCustomerId?: string,
): Promise<CustomerRow | undefined> {
  const customerService =
    container.resolve<ICustomerModuleService>(Modules.CUSTOMER)
  const rows = await customerService.listCustomers(
    { email: { $ilike: escapeLikePattern(normalizedEmail) } } as never,
    { select: ["id", "email", "has_account"] },
  )

  return selectCustomerMatch(
    rows as CustomerRow[],
    normalizedEmail,
    linkedCustomerId,
  )
}

async function findAuthIdentity(
  container: MedusaContainer,
  normalizedEmail: string,
): Promise<AuthIdentityDTO | undefined> {
  const query = queryOf(container)
  const { data } = await query.graph({
    entity: "provider_identity",
    fields: ["id", "provider", "entity_id", "auth_identity.id"],
    filters: { entity_id: { $ilike: escapeLikePattern(normalizedEmail) } },
  })

  const matches = (
    data as ProviderIdentityRow[]
  ).filter(
    (row) =>
      typeof row.entity_id === "string" &&
      normalizeEmail(row.entity_id) === normalizedEmail,
  )

  const identityIds = new Set(
    matches
      .map((row) => row.auth_identity?.id)
      .filter((id): id is string => typeof id === "string" && id.length > 0),
  )

  // Different providers carrying the same address are ambiguous ownership.
  if (identityIds.size > 1) {
    throw new SubscriptionSignInRejectedError()
  }

  const authIdentityId = [...identityIds][0]
  if (!authIdentityId) {
    return undefined
  }

  const authModule = container.resolve<IAuthModuleService>(Modules.AUTH)
  return authModule.retrieveAuthIdentity(authIdentityId, {
    relations: ["provider_identities"],
  })
}

async function createEmailPassIdentity(
  container: MedusaContainer,
  normalizedEmail: string,
): Promise<AuthIdentityDTO> {
  const authModule = container.resolve<IAuthModuleService>(Modules.AUTH)
  const identity = await authModule.createAuthIdentities({
    provider_identities: [
      {
        provider: "emailpass",
        entity_id: normalizedEmail,
        // No password: the address is verified through the code only.
        provider_metadata: {},
      },
    ],
  })

  return identity
}

async function linkIdentityToCustomer(
  container: MedusaContainer,
  authIdentityId: string,
  customerId: string,
): Promise<void> {
  await setAuthAppMetadataWorkflow(container).run({
    input: { authIdentityId, actorType: "customer", value: customerId },
  })
}

async function markCustomerAccount(
  container: MedusaContainer,
  customerId: string,
): Promise<void> {
  await updateCustomersWorkflow(container).run({
    input: {
      selector: { id: customerId },
      update: { has_account: true } as unknown as CustomerUpdatableFields,
    },
  })
}

async function createCustomerForIdentity(
  container: MedusaContainer,
  authIdentityId: string,
  normalizedEmail: string,
): Promise<{ id: string }> {
  const { result } = await createCustomerAccountWorkflow(container).run({
    input: {
      authIdentityId,
      customerData: { email: normalizedEmail },
    },
  })

  return result
}

/**
 * Resolves exactly one retail customer for a verified address, creating a
 * customer and/or an emailpass identity only when that is safe. Runs under a
 * per-address Redis lock so two different valid codes issued in quick
 * succession cannot create duplicate customers.
 */
export async function resolveSubscriptionSignInActor(
  container: MedusaContainer,
  email: string,
): Promise<SubscriptionSignInActor> {
  const normalizedEmail = normalizeEmail(email)
  const secret = resolveSubscriptionSignInSecret(container)
  const locking = resolveSubscriptionSignInLocking(container)
  const lockKey = `subscription-sign-in:identity:${subscriptionSignInEmailKey(
    secret,
    normalizedEmail,
  )}`

  return runWithSubscriptionSignInLock(locking, lockKey, async () => {
    const authModule = container.resolve<IAuthModuleService>(Modules.AUTH)
    const query = queryOf(container)

    await assertNoStaffUser(query, normalizedEmail)

    const authIdentity = await findAuthIdentity(container, normalizedEmail)
    const linkedCustomerId =
      typeof authIdentity?.app_metadata?.customer_id === "string"
        ? authIdentity.app_metadata.customer_id
        : undefined
    const customer = await findCustomer(
      container,
      normalizedEmail,
      linkedCustomerId,
    )

    if (authIdentity) {
      assertPasswordlessAppMetadata(authIdentity.app_metadata)
      await assertNoMfa(authModule, authIdentity.id)

      const emailPassIdentity = (authIdentity.provider_identities ?? []).filter(
        (provider) =>
          provider.provider === "emailpass" &&
          normalizeEmail(provider.entity_id) === normalizedEmail,
      )
      if (emailPassIdentity.length !== 1) {
        throw new SubscriptionSignInRejectedError()
      }

      if (linkedCustomerId) {
        if (!customer || customer.id !== linkedCustomerId) {
          throw new SubscriptionSignInRejectedError()
        }

        await assertNotEmployee(query, customer.id)

        if (customer.has_account !== true) {
          await markCustomerAccount(container, customer.id)
        }

        return { customerId: customer.id, authIdentityId: authIdentity.id }
      }

      // An unfinished password registration may predate proof of email
      // ownership. Do not attach the verified customer to those credentials.
      if (emailPassIdentity[0].provider_metadata?.password) {
        throw new SubscriptionSignInRejectedError()
      }

      if (customer) {
        // A registered customer without an identity link would mean ownership
        // is unclear: fail closed instead of minting a second identity.
        if (customer.has_account === true) {
          throw new SubscriptionSignInRejectedError()
        }

        await assertNotEmployee(query, customer.id)
        await linkIdentityToCustomer(container, authIdentity.id, customer.id)
        await markCustomerAccount(container, customer.id)

        return { customerId: customer.id, authIdentityId: authIdentity.id }
      }

      // A previous passwordless attempt may have created the identity before
      // the customer workflow completed.
      const created = await createCustomerForIdentity(
        container,
        authIdentity.id,
        normalizedEmail,
      )

      return { customerId: created.id, authIdentityId: authIdentity.id }
    }

    if (customer?.has_account === true) {
      throw new SubscriptionSignInRejectedError()
    }

    // Check before creating an identity or touching the customer, so an
    // employee account is never mutated by a rejected retail sign-in.
    if (customer) {
      await assertNotEmployee(query, customer.id)
    }

    const identity = await createEmailPassIdentity(container, normalizedEmail)

    if (customer) {
      // Promote the existing guest customer instead of creating a duplicate.
      await linkIdentityToCustomer(container, identity.id, customer.id)
      await markCustomerAccount(container, customer.id)

      return { customerId: customer.id, authIdentityId: identity.id }
    }

    const created = await createCustomerForIdentity(
      container,
      identity.id,
      normalizedEmail,
    )

    return { customerId: created.id, authIdentityId: identity.id }
  })
}

/**
 * Re-checks every refusal condition immediately before signing a token. This
 * runs outside the workflow so a JWT is never persisted as a step result.
 */
export async function assertSubscriptionSignInActorEligible(
  container: MedusaContainer,
  input: { customerId: string; authIdentityId: string; email: string },
): Promise<SubscriptionSignInEligibility> {
  const normalizedEmail = normalizeEmail(input.email)
  const authModule = container.resolve<IAuthModuleService>(Modules.AUTH)
  const query = queryOf(container)

  await assertNoStaffUser(query, normalizedEmail)

  const authIdentity = await authModule.retrieveAuthIdentity(
    input.authIdentityId,
    { relations: ["provider_identities"] },
  )

  assertPasswordlessAppMetadata(authIdentity.app_metadata)
  if (authIdentity.app_metadata?.customer_id !== input.customerId) {
    throw new SubscriptionSignInRejectedError()
  }

  await assertNoMfa(authModule, authIdentity.id)

  const providerIdentity = (authIdentity.provider_identities ?? []).find(
    (provider) =>
      provider.provider === "emailpass" &&
      normalizeEmail(provider.entity_id) === normalizedEmail,
  )
  if (!providerIdentity) {
    throw new SubscriptionSignInRejectedError()
  }

  const customerService =
    container.resolve<ICustomerModuleService>(Modules.CUSTOMER)
  const customers = await customerService.listCustomers(
    { id: input.customerId },
    { select: ["id", "email", "has_account"] },
  )
  const customer = (customers as CustomerRow[]).find(
    (row) => row.id === input.customerId,
  )

  if (
    !customer ||
    normalizeEmail(customer.email ?? "") !== normalizedEmail ||
    customer.has_account !== true
  ) {
    throw new SubscriptionSignInRejectedError()
  }

  await assertNotEmployee(query, input.customerId)

  return { authIdentity, providerIdentity }
}
