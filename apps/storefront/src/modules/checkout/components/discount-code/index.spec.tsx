import { applyPromoCode, removePromoCode } from "@lib/data/cart"
import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"
import DiscountCode from "./index"

vi.mock("@lib/data/cart", () => ({
  applyPromoCode: vi.fn(),
  removePromoCode: vi.fn(),
}))

it("announces applying and removing a coupon in the same mounted status", async () => {
  vi.mocked(applyPromoCode).mockResolvedValue({ success: true })
  vi.mocked(removePromoCode).mockResolvedValue({ success: true })
  const user = userEvent.setup()
  const cart = { id: "cart_1", promotions: [], currency_code: "usd" } as unknown as HttpTypes.StoreCart
  const { rerender } = render(<DiscountCode cart={cart} />)
  const status = screen.getByRole("status")
  expect(status).toBeEmptyDOMElement()

  await user.type(screen.getByLabelText("Coupon or promo code"), "welcome10")
  await user.click(screen.getByRole("button", { name: "Apply" }))
  expect(applyPromoCode).toHaveBeenCalledWith("WELCOME10")
  expect(status).toHaveTextContent("Coupon WELCOME10 applied.")

  const promotion = { id: "promo_1", code: "WELCOME10", is_automatic: false } as HttpTypes.StoreCartPromotion
  rerender(<DiscountCode cart={{ ...cart, promotions: [promotion] }} />)
  await user.click(screen.getByRole("button", { name: "Remove coupon WELCOME10" }))
  rerender(<DiscountCode cart={cart} />)

  expect(removePromoCode).toHaveBeenCalledWith("WELCOME10")
  expect(screen.getByRole("status")).toBe(status)
  expect(status).toHaveTextContent("Coupon WELCOME10 removed.")
})
