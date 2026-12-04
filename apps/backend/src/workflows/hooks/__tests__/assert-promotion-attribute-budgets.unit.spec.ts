import { asValue } from "@medusajs/framework/awilix"
import {
  ContainerRegistrationKeys,
  createMedusaContainer,
  MedusaError,
} from "@medusajs/framework/utils"
import { assertPromotionAttributeBudgets } from "../assert-promotion-attribute-budgets"

type Budget = {
  id: string
  type: string
  attribute: string
  limit: number | null
}

const promotion = (budget: Budget | null, code = "AMB15") => ({
  code,
  campaign: budget ? { budget } : null,
})

const emailBudget: Budget = {
  id: "probudg_1",
  type: "use_by_attribute",
  attribute: "customer_email",
  limit: 1,
}

function setup(cart: object | undefined, usages: object[] = []) {
  const graph = jest.fn(async ({ entity }: { entity: string }) =>
    entity === "cart" ? { data: cart ? [cart] : [] } : { data: usages },
  )
  const container = createMedusaContainer()
  container.register(ContainerRegistrationKeys.QUERY, asValue({ graph }))
  return { container, graph }
}

const usageQueries = (graph: jest.Mock) =>
  graph.mock.calls.filter(([arg]) => arg.entity === "campaign_budget_usage")

describe("assertPromotionAttributeBudgets", () => {
  it("passes a cart without promotions", async () => {
    const { container, graph } = setup({ email: "a@x.com", promotions: [] })
    await expect(
      assertPromotionAttributeBudgets(container, "cart_1"),
    ).resolves.toBeUndefined()
    expect(usageQueries(graph)).toHaveLength(0)
  })

  it("passes a missing cart", async () => {
    const { container } = setup(undefined)
    await expect(
      assertPromotionAttributeBudgets(container, "cart_1"),
    ).resolves.toBeUndefined()
  })

  it.each([
    ["no campaign", null],
    ["a usage budget", { ...emailBudget, type: "usage" }],
    ["a spend budget", { ...emailBudget, type: "spend" }],
    ["spend_by_attribute", { ...emailBudget, type: "spend_by_attribute" }],
    ["no limit", { ...emailBudget, limit: null }],
  ])("ignores %s", async (_name, budget) => {
    const { container, graph } = setup(
      { email: "a@x.com", promotions: [promotion(budget as Budget | null)] },
      [{ attribute_value: "a@x.com", used: 5 }],
    )
    await expect(
      assertPromotionAttributeBudgets(container, "cart_1"),
    ).resolves.toBeUndefined()
    expect(usageQueries(graph)).toHaveLength(0)
  })

  it("passes when usage is below the limit", async () => {
    const { container } = setup(
      { email: "a@x.com", promotions: [promotion(emailBudget)] },
      [{ attribute_value: "a@x.com", used: 0 }],
    )
    await expect(
      assertPromotionAttributeBudgets(container, "cart_1"),
    ).resolves.toBeUndefined()
  })

  it("passes when the email has no usage row", async () => {
    const { container } = setup(
      { email: "a@x.com", promotions: [promotion(emailBudget)] },
      [],
    )
    await expect(
      assertPromotionAttributeBudgets(container, "cart_1"),
    ).resolves.toBeUndefined()
  })

  it("throws when usage is at the limit", async () => {
    const { container } = setup(
      { email: "a@x.com", promotions: [promotion(emailBudget)] },
      [{ attribute_value: "a@x.com", used: 1 }],
    )
    const error = await assertPromotionAttributeBudgets(
      container,
      "cart_1",
    ).catch((e) => e)
    expect(error).toBeInstanceOf(MedusaError)
    expect(error.type).toBe(MedusaError.Types.NOT_ALLOWED)
    expect(error.message).toBe(
      "The code AMB15 has already been used with this email address. Remove it to place your order",
    )
  })

  it("looks up the email case-insensitively", async () => {
    const { container, graph } = setup(
      { email: "Friend@Example.com", promotions: [promotion(emailBudget)] },
      [{ attribute_value: "friend@example.com", used: 1 }],
    )
    await expect(
      assertPromotionAttributeBudgets(container, "cart_1"),
    ).rejects.toMatchObject({ type: MedusaError.Types.NOT_ALLOWED })
    expect(usageQueries(graph)[0][0].filters).toEqual({
      budget_id: "probudg_1",
      attribute_value: { $ilike: "Friend@Example.com" },
    })
  })

  it("escapes LIKE wildcards and backslashes in the email", async () => {
    const { container, graph } = setup(
      { email: "a_b%c\\d@x.com", promotions: [promotion(emailBudget)] },
      [],
    )
    await assertPromotionAttributeBudgets(container, "cart_1")
    expect(usageQueries(graph)[0][0].filters.attribute_value).toEqual({
      $ilike: "a\\_b\\%c\\\\d@x.com",
    })
  })

  it("ignores a usage row whose value only matches as a pattern", async () => {
    const { container } = setup(
      { email: "a_b@x.com", promotions: [promotion(emailBudget)] },
      [{ attribute_value: "axb@x.com", used: 1 }],
    )
    await expect(
      assertPromotionAttributeBudgets(container, "cart_1"),
    ).resolves.toBeUndefined()
  })

  it("checks customer_id budgets against the cart customer", async () => {
    const budget = { ...emailBudget, attribute: "customer_id", limit: 2 }
    const { container, graph } = setup(
      {
        email: "a@x.com",
        customer_id: "cus_1",
        promotions: [promotion(budget)],
      },
      [{ attribute_value: "cus_1", used: 2 }],
    )
    await expect(
      assertPromotionAttributeBudgets(container, "cart_1"),
    ).rejects.toMatchObject({
      message:
        "The code AMB15 has already been used with this account. Remove it to place your order",
    })
    expect(usageQueries(graph)[0][0].filters.attribute_value).toEqual(["cus_1"])
  })

  it("skips a budget whose attribute the cart does not have", async () => {
    const budget = { ...emailBudget, attribute: "customer_id" }
    const { container, graph } = setup({
      email: "a@x.com",
      customer_id: null,
      promotions: [promotion(budget)],
    })
    await expect(
      assertPromotionAttributeBudgets(container, "cart_1"),
    ).resolves.toBeUndefined()
    expect(usageQueries(graph)).toHaveLength(0)
  })
})
