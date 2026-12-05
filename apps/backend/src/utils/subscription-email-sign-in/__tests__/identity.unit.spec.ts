import type {
  IAuthModuleService,
  ICustomerModuleService,
  MedusaContainer,
} from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  assertNoEnabledMfa,
  assertPasswordlessAppMetadata,
  assertSubscriptionSignInActorEligible,
  selectCustomerMatch,
} from "../identity"
import { escapeLikePattern, singleExactEmailMatch } from "../email"
import { SubscriptionSignInRejectedError } from "../errors"

const authIdentity = {
  id: "authid_1",
  app_metadata: { customer_id: "cus_1" },
  provider_identities: [
    {
      id: "pident_1",
      provider: "emailpass",
      entity_id: "buyer@example.com",
      user_metadata: { email: "buyer@example.com" },
    },
  ],
}

const eligibleCustomer = {
  id: "cus_1",
  email: "buyer@example.com",
  has_account: true,
}

function setup(
  overrides: {
    identity?: Record<string, unknown>
    mfa?: unknown[]
    users?: unknown[]
    customers?: unknown[]
    employees?: unknown[]
  } = {},
) {
  const identity = overrides.identity ?? authIdentity
  const authModule = {
    retrieveAuthIdentity: jest.fn().mockResolvedValue(identity),
    listAuthMfa: jest.fn().mockResolvedValue(overrides.mfa ?? []),
  } as unknown as IAuthModuleService
  const customerModule = {
    listCustomers: jest
      .fn()
      .mockResolvedValue(overrides.customers ?? [eligibleCustomer]),
  } as unknown as ICustomerModuleService
  const graph = jest.fn(
    async ({ entity }: { entity: string; filters: Record<string, unknown> }) => {
      if (entity === "user") {
        return { data: overrides.users ?? [] }
      }
      if (entity === "provider_identity") {
        return {
          data: authIdentity.provider_identities.map((provider) => ({
            ...provider,
            auth_identity: { id: identity.id },
          })),
        }
      }
      if (entity === "customer") {
        return {
          data: overrides.employees ?? [{ id: "cus_1", employee: null }],
        }
      }
      return { data: [] }
    },
  )
  const container = {
    resolve: (key: string) => {
      if (key === Modules.AUTH) return authModule
      if (key === Modules.CUSTOMER) return customerModule
      if (key === ContainerRegistrationKeys.QUERY) return { graph }
      throw new Error(`unexpected dependency ${key}`)
    },
  } as unknown as MedusaContainer

  return { container, authModule, customerModule, graph }
}

const eligibilityInput = {
  customerId: "cus_1",
  authIdentityId: "authid_1",
  email: "Buyer@Example.com",
}

describe("subscription sign-in email matching", () => {
  it("escapes LIKE wildcards and backslashes", () => {
    expect(escapeLikePattern("a_b%c\\d@x.com")).toBe("a\\_b\\%c\\\\d@x.com")
  })

  it("matches case-insensitively but only exactly", () => {
    const rows = [{ email: "a_b@x.com" }, { email: "axb@x.com" }]

    expect(
      singleExactEmailMatch(rows, (row) => row.email, "A_B@x.com"),
    ).toEqual({ email: "a_b@x.com" })
  })

  it("rejects ambiguous ownership", () => {
    const rows = [{ email: "buyer@example.com" }, { email: "Buyer@Example.com" }]

    expect(() =>
      singleExactEmailMatch(rows, (row) => row.email, "buyer@example.com"),
    ).toThrow(SubscriptionSignInRejectedError)
  })
})

describe("selectCustomerMatch", () => {
  it("keeps the linked registered customer when only a guest duplicate exists", () => {
    const rows = [
      { id: "cus_1", email: "buyer@example.com", has_account: true },
      { id: "cus_guest", email: "Buyer@Example.com", has_account: false },
    ]

    expect(
      selectCustomerMatch(rows, "buyer@example.com", "cus_1"),
    ).toMatchObject({ id: "cus_1" })
  })

  it("rejects a second registered customer for the same address", () => {
    const rows = [
      { id: "cus_1", email: "buyer@example.com", has_account: true },
      { id: "cus_2", email: "Buyer@Example.com", has_account: true },
    ]

    expect(() =>
      selectCustomerMatch(rows, "buyer@example.com", "cus_1"),
    ).toThrow(SubscriptionSignInRejectedError)
  })

  it("rejects duplicate rows when no identity is linked yet", () => {
    const rows = [
      { id: "cus_1", email: "buyer@example.com", has_account: false },
      { id: "cus_2", email: "Buyer@Example.com", has_account: false },
    ]

    expect(() =>
      selectCustomerMatch(rows, "buyer@example.com"),
    ).toThrow(SubscriptionSignInRejectedError)
  })
})

describe("subscription sign-in privilege checks", () => {
  it("only allows the customer actor link", () => {
    expect(() =>
      assertPasswordlessAppMetadata({ customer_id: "cus_1", role: "customer" }),
    ).not.toThrow()
    expect(() =>
      assertPasswordlessAppMetadata({
        customer_id: "cus_1",
        user_id: "user_1",
      }),
    ).toThrow(SubscriptionSignInRejectedError)
    expect(() =>
      assertPasswordlessAppMetadata({
        customer_id: "cus_1",
        employee_id: "emp_1",
      }),
    ).toThrow(SubscriptionSignInRejectedError)
  })

  it("refuses enabled MFA factors", () => {
    expect(() => assertNoEnabledMfa([])).not.toThrow()
    expect(() =>
      assertNoEnabledMfa([{ id: "authmfa_1", status: "enabled" }]),
    ).toThrow(SubscriptionSignInRejectedError)
  })
})

describe("assertSubscriptionSignInActorEligible", () => {
  it("returns the emailpass provider identity for an eligible customer", async () => {
    const { container } = setup()

    await expect(
      assertSubscriptionSignInActorEligible(container, eligibilityInput),
    ).resolves.toMatchObject({
      authIdentity: { id: "authid_1" },
      providerIdentity: { id: "pident_1", provider: "emailpass" },
    })
  })

  it("refuses an identity with an enabled MFA factor", async () => {
    const { container } = setup({ mfa: [{ id: "authmfa_1" }] })

    await expect(
      assertSubscriptionSignInActorEligible(container, eligibilityInput),
    ).rejects.toBeInstanceOf(SubscriptionSignInRejectedError)
  })

  it("refuses a staff identity link", async () => {
    const { container } = setup({
      identity: {
        ...authIdentity,
        app_metadata: { customer_id: "cus_1", user_id: "user_1" },
      },
    })

    await expect(
      assertSubscriptionSignInActorEligible(container, eligibilityInput),
    ).rejects.toBeInstanceOf(SubscriptionSignInRejectedError)
  })

  it("refuses an address owned by an admin user", async () => {
    const { container } = setup({
      users: [{ id: "user_1", email: "buyer@example.com" }],
    })

    await expect(
      assertSubscriptionSignInActorEligible(container, eligibilityInput),
    ).rejects.toBeInstanceOf(SubscriptionSignInRejectedError)
  })

  it("refuses a company employee customer", async () => {
    const { container } = setup({
      employees: [{ id: "cus_1", employee: { id: "emp_1" } }],
    })

    await expect(
      assertSubscriptionSignInActorEligible(container, eligibilityInput),
    ).rejects.toBeInstanceOf(SubscriptionSignInRejectedError)
  })

  it("refuses an identity linked to a different customer", async () => {
    const { container } = setup({
      identity: {
        ...authIdentity,
        app_metadata: { customer_id: "cus_other" },
      },
    })

    await expect(
      assertSubscriptionSignInActorEligible(container, eligibilityInput),
    ).rejects.toBeInstanceOf(SubscriptionSignInRejectedError)
  })

  it("refuses a customer email that does not match the verified address", async () => {
    const { container } = setup({
      customers: [
        { id: "cus_1", email: "someone-else@example.com", has_account: true },
      ],
    })

    await expect(
      assertSubscriptionSignInActorEligible(container, eligibilityInput),
    ).rejects.toBeInstanceOf(SubscriptionSignInRejectedError)
  })
})
