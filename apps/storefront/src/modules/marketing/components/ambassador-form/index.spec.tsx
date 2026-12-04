import { submitAmbassadorApplication } from "@lib/data/marketing"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, expect, it, vi } from "vitest"
import AmbassadorForm from "./index"

vi.mock("@lib/data/marketing", () => ({
  submitAmbassadorApplication: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(submitAmbassadorApplication).mockReset()
})

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Your name/), "Mei Qi")
  await user.type(screen.getByLabelText(/Email/), "meiqi@example.com")
  await user.selectOptions(screen.getByLabelText(/Country/), "CA")
  await user.type(screen.getByLabelText(/Where you share/), "@meiqi on Instagram")
}

it("renders every field with an accessible name", () => {
  render(<AmbassadorForm />)

  for (const name of [
    /Your name/,
    /Email/,
    /Country/,
    /Where you share/,
    /How you drink or use our matcha/,
  ]) {
    expect(screen.getByLabelText(name)).toBeInTheDocument()
  }

  const country = screen.getByLabelText(/Country/)
  expect(country).toBeRequired()
  expect(country).toHaveValue("")
  expect(country).toHaveTextContent("United States")
  expect(country).toHaveTextContent("Canada")
  expect(country).not.toHaveTextContent("Other")
  expect(screen.getByLabelText(/Where you share/)).toBeRequired()
  expect(screen.getByLabelText(/How you drink/)).not.toBeRequired()
  expect(screen.getByRole("button", { name: "Join us today" })).toBeInTheDocument()
})

it("hides the honeypot from assistive tech and keyboard users", () => {
  const { container } = render(<AmbassadorForm />)
  const honeypot = container.querySelector<HTMLInputElement>("input[name=company_website]")

  expect(honeypot).not.toBeNull()
  expect(honeypot).toHaveAttribute("tabindex", "-1")
  expect(honeypot).toHaveAttribute("autocomplete", "off")
  expect(honeypot?.closest("[aria-hidden=true]")).not.toBeNull()
})

it("has no marketing consent checkbox", () => {
  render(<AmbassadorForm />)

  expect(screen.queryAllByRole("checkbox")).toHaveLength(0)
})

it("shows the thank-you message naming the email after a successful send", async () => {
  vi.mocked(submitAmbassadorApplication).mockResolvedValue({
    status: "success",
    email: "meiqi@example.com",
  })
  const user = userEvent.setup()
  render(<AmbassadorForm />)

  await fillRequired(user)
  await user.type(screen.getByLabelText(/How you drink/), "Usually iced, with oat milk.")
  await user.click(screen.getByRole("button", { name: "Join us today" }))

  const thanks = await screen.findByTestId("ambassador-success")
  expect(thanks).toHaveTextContent("meiqi@example.com")
  expect(thanks).toHaveTextContent("We reply within 1 business day.")
  expect(screen.queryByTestId("ambassador-form")).toBeNull()

  const formData = vi.mocked(submitAmbassadorApplication).mock.calls[0][1]
  expect(formData.get("name")).toBe("Mei Qi")
  expect(formData.get("email")).toBe("meiqi@example.com")
  expect(formData.get("country")).toBe("CA")
  expect(formData.get("where_you_share")).toBe("@meiqi on Instagram")
  expect(formData.get("message")).toBe("Usually iced, with oat milk.")
  expect(formData.get("company_website")).toBe("")
})

it("shows the server error and keeps what was typed", async () => {
  vi.mocked(submitAmbassadorApplication).mockResolvedValue({
    status: "error",
    message: "We could not send your request just now. Please try again, or write to hello@guiruimatcha.com.",
  })
  const user = userEvent.setup()
  render(<AmbassadorForm />)

  await fillRequired(user)
  await user.click(screen.getByRole("button", { name: "Join us today" }))

  expect(await screen.findByRole("alert")).toHaveTextContent("hello@guiruimatcha.com")
  expect(screen.getByLabelText(/Your name/)).toHaveValue("Mei Qi")
  expect(screen.getByLabelText(/Where you share/)).toHaveValue("@meiqi on Instagram")
  expect(screen.getByTestId("ambassador-form")).toBeInTheDocument()
})
