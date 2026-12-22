import type { HttpTypes } from "@medusajs/types"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { updateCustomer } from "@lib/data/customer"
import ProfileEmail from "../profile-email"
import ProfileName from "../profile-name"
import ProfilePhone from "../profile-phone"

vi.mock("@lib/data/customer", () => ({ updateCustomer: vi.fn() }))

it("keeps closed controls out of the page and sign-in email read-only", () => {
  const customer = {
    first_name: null,
    last_name: null,
    email: "shopper@example.com",
    phone: null,
  } as HttpTypes.StoreCustomer
  render(
    <>
      <ProfileName customer={customer} />
      <ProfileEmail customer={customer} />
      <ProfilePhone customer={customer} />
    </>
  )
  expect(screen.getByText("No name added")).toBeInTheDocument()
  expect(screen.getByText("No phone number")).toBeInTheDocument()
  expect(screen.queryByText(/null/)).toBeNull()
  expect(screen.queryByRole("textbox")).toBeNull()
  const email = within(screen.getByTestId("account-email-editor"))
  expect(email.getByText(customer.email)).toBeInTheDocument()
  expect(email.queryByRole("button")).toBeNull()
  const phone = within(screen.getByTestId("account-phone-editor"))
  fireEvent.click(phone.getByText("Edit"))
  fireEvent.change(phone.getByRole("textbox"), { target: { value: "123" } })
  fireEvent.click(phone.getByText("Cancel"))
  expect(screen.queryByRole("textbox")).toBeNull()
  fireEvent.click(phone.getByText("Edit"))
  expect(phone.getByRole("textbox")).toHaveValue("")
})

it("shows the shipping name in both the summary and editable fields", async () => {
  render(<ProfileName customer={{ first_name: "Lee", last_name: "Wu" }} />)
  expect(screen.getByText("Lee Wu")).toBeInTheDocument()
  fireEvent.click(screen.getByText("Edit"))
  const first = screen.getByLabelText(/First name/)
  expect(first).toHaveValue("Lee")
  expect(screen.getByLabelText(/Last name/)).toHaveValue("Wu")
  fireEvent.change(first, { target: { value: "Lin" } })
  fireEvent.click(screen.getByText("Save changes"))
  expect(await screen.findByRole("status")).toHaveTextContent("Name updated")
  expect(updateCustomer).toHaveBeenCalledWith({ first_name: "Lin", last_name: "Wu" })
  expect(screen.queryByRole("textbox")).toBeNull()
})
