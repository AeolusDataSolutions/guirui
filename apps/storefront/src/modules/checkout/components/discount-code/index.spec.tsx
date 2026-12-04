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

it("shows a neutral pending message when the code is saved for checkout", async () => {
  vi.mocked(applyPromoCode).mockResolvedValue({
    success: true,
    pending: true,
    message: "MEIQI15 will be applied at checkout, once we have your email.",
  })
  const user = userEvent.setup()
  const cart = { id: "cart_1", promotions: [], currency_code: "usd" } as unknown as HttpTypes.StoreCart
  render(<DiscountCode cart={cart} />)

  await user.type(screen.getByLabelText("Coupon or promo code"), "meiqi15")
  await user.click(screen.getByRole("button", { name: "Apply" }))

  expect(screen.getByTestId("discount-pending-message")).toHaveTextContent(
    "MEIQI15 will be applied at checkout, once we have your email."
  )
  expect(screen.queryByRole("alert")).toBeNull()
})

it("shows the friendly message when the code was already used with this email", async () => {
  vi.mocked(applyPromoCode).mockResolvedValue({
    success: false,
    error: "This code couldn't be applied to this order. Ambassador codes work once per email address, so it may already have been used.",
  })
  const user = userEvent.setup()
  const cart = { id: "cart_1", promotions: [], currency_code: "usd" } as unknown as HttpTypes.StoreCart
  render(<DiscountCode cart={cart} />)

  await user.type(screen.getByLabelText("Coupon or promo code"), "meiqi15")
  await user.click(screen.getByRole("button", { name: "Apply" }))

  expect(screen.getByRole("alert")).toHaveTextContent(/once per email address/)
})

it("explains when an applied code replaced the bundle discount, and clears it on removal", async () => {
  vi.mocked(applyPromoCode).mockResolvedValue({
    success: true,
    message:
      "Your code replaces the bundle discount, since the two can't be combined. Remove the code to get the bundle discount back.",
  })
  vi.mocked(removePromoCode).mockResolvedValue({ success: true })
  const user = userEvent.setup()
  const cart = { id: "cart_1", promotions: [], currency_code: "usd" } as unknown as HttpTypes.StoreCart
  const { rerender } = render(<DiscountCode cart={cart} />)

  await user.type(screen.getByLabelText("Coupon or promo code"), "meiqi15")
  await user.click(screen.getByRole("button", { name: "Apply" }))

  expect(screen.getByTestId("discount-pending-message")).toHaveTextContent(
    /replaces the bundle discount/
  )
  expect(screen.getByRole("status")).toHaveTextContent(/Coupon MEIQI15 applied\. Your code replaces/)
  expect(screen.queryByRole("alert")).toBeNull()

  const promotion = { id: "promo_1", code: "MEIQI15", is_automatic: false } as HttpTypes.StoreCartPromotion
  rerender(<DiscountCode cart={{ ...cart, promotions: [promotion] }} />)
  await user.click(screen.getByRole("button", { name: "Remove coupon MEIQI15" }))
  expect(screen.queryByTestId("discount-pending-message")).toBeNull()
})

it("notes a held referral code that is not on the cart yet", () => {
  const cart = { id: "cart_1", promotions: [], currency_code: "usd" } as unknown as HttpTypes.StoreCart
  render(<DiscountCode cart={cart} pendingReferralCode="MEIQI15" />)
  expect(screen.getByTestId("discount-pending-referral")).toHaveTextContent(
    "Your code MEIQI15 will be applied at checkout."
  )
})
