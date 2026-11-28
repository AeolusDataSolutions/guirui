import { asValue } from "@medusajs/framework/awilix"
import {
  ContainerRegistrationKeys,
  createMedusaContainer,
  MedusaError,
} from "@medusajs/framework/utils"
import { assertWholesaleCartAccess } from "../assert-wholesale-access"

it("rejects a missing cart with Cart not found", async () => {
  const container = createMedusaContainer()
  const graph = jest.fn().mockResolvedValue({ data: [] })
  container.register(ContainerRegistrationKeys.QUERY, asValue({ graph }))

  await expect(
    assertWholesaleCartAccess(container, "cart_missing"),
  ).rejects.toMatchObject({
    type: MedusaError.Types.NOT_FOUND,
    message: "Cart not found.",
  })
  expect(graph).toHaveBeenCalledWith(
    expect.objectContaining({ entity: "cart", filters: { id: "cart_missing" } }),
  )
})
