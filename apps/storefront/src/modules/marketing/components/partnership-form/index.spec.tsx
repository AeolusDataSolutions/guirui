import { submitPartnershipInquiry } from "@lib/data/marketing"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, expect, it, vi } from "vitest"
import PartnershipForm from "./index"

vi.mock("@lib/data/marketing", () => ({
  submitPartnershipInquiry: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(submitPartnershipInquiry).mockReset()
})

it("renders every field with an accessible name", () => {
  render(<PartnershipForm />)

  for (const name of [
    /Your name/,
    /Email/,
    /Business or organization/,
    "Country",
    "City",
    "Website or social handles",
    "Audience or customers you reach",
    "Timeline",
    "Tell us about your idea",
  ]) {
    expect(screen.getByLabelText(name)).toBeInTheDocument()
  }

  const group = screen.getByRole("group", { name: /How would you like to work together/ })
  for (const label of [
    "Cafés",
    "Tastings and pop-ups",
    "Sampling",
    "Collaborations",
    "Corporate gifting",
    "Creators",
    "Something else",
  ]) {
    expect(group).toHaveTextContent(label)
  }
  // Seven partnership types plus the optional, unchecked newsletter checkbox.
  expect(screen.getAllByRole("checkbox")).toHaveLength(8)
  expect(screen.getByLabelText(/letters from the mountain/)).not.toBeChecked()
})

it("hides the honeypot from assistive tech and keyboard users", () => {
  const { container } = render(<PartnershipForm />)
  const honeypot = container.querySelector<HTMLInputElement>("input[name=company_website]")

  expect(honeypot).not.toBeNull()
  expect(honeypot).toHaveAttribute("tabindex", "-1")
  expect(honeypot).toHaveAttribute("autocomplete", "off")
  expect(honeypot?.closest("[aria-hidden=true]")).not.toBeNull()
})

it("asks for at least one partnership type before submitting", async () => {
  const user = userEvent.setup()
  render(<PartnershipForm />)

  await user.type(screen.getByLabelText(/Your name/), "Mei Lin")
  await user.type(screen.getByLabelText(/Email/), "mei@example.com")
  await user.type(screen.getByLabelText(/Business or organization/), "Run club")
  await user.click(screen.getByRole("button", { name: "Send" }))

  expect(screen.getByRole("alert")).toHaveTextContent("Choose at least one way to work together.")
  expect(submitPartnershipInquiry).not.toHaveBeenCalled()
})

it("shows the thank-you message naming the email after a successful send", async () => {
  vi.mocked(submitPartnershipInquiry).mockResolvedValue({
    status: "success",
    email: "mei@example.com",
  })
  const user = userEvent.setup()
  render(<PartnershipForm />)

  await user.type(screen.getByLabelText(/Your name/), "Mei Lin")
  await user.type(screen.getByLabelText(/Email/), "mei@example.com")
  await user.type(screen.getByLabelText(/Business or organization/), "Run club")
  await user.click(screen.getByLabelText("Sampling"))
  await user.click(screen.getByRole("button", { name: "Send" }))

  const thanks = await screen.findByTestId("partnership-success")
  expect(thanks).toHaveTextContent("mei@example.com")
  expect(thanks).toHaveTextContent("We reply within 1 business day.")
  expect(screen.queryByTestId("partnership-form")).toBeNull()

  const formData = vi.mocked(submitPartnershipInquiry).mock.calls[0][1]
  expect(formData.getAll("partnership_types")).toEqual(["sampling"])
})

it("shows the server error and keeps the form", async () => {
  vi.mocked(submitPartnershipInquiry).mockResolvedValue({
    status: "error",
    message: "Something went wrong. Please try again.",
  })
  const user = userEvent.setup()
  render(<PartnershipForm />)

  await user.type(screen.getByLabelText(/Your name/), "Mei Lin")
  await user.type(screen.getByLabelText(/Email/), "mei@example.com")
  await user.type(screen.getByLabelText(/Business or organization/), "Run club")
  await user.click(screen.getByLabelText("Sampling"))
  await user.click(screen.getByRole("button", { name: "Send" }))

  expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument()
  expect(screen.getByLabelText(/Your name/)).toHaveValue("Mei Lin")
})

it("sends marketing_consent and shows the confirmation hint when the newsletter was accepted", async () => {
  vi.mocked(submitPartnershipInquiry).mockResolvedValue({
    status: "success",
    email: "mei@example.com",
    newsletterAccepted: true,
  })
  const user = userEvent.setup()
  render(<PartnershipForm />)

  await user.type(screen.getByLabelText(/Your name/), "Mei Lin")
  await user.type(screen.getByLabelText(/Email/), "mei@example.com")
  await user.type(screen.getByLabelText(/Business or organization/), "Run club")
  await user.click(screen.getByLabelText("Sampling"))
  await user.click(screen.getByLabelText(/letters from the mountain/))
  await user.click(screen.getByRole("button", { name: "Send" }))

  expect(await screen.findByTestId("partnership-success")).toHaveTextContent(
    "Check your inbox to confirm your newsletter signup."
  )
  const formData = vi.mocked(submitPartnershipInquiry).mock.calls[0][1]
  expect(formData.get("marketing_consent")).toBe("on")
})

it("omits the newsletter hint when the box was left unchecked", async () => {
  vi.mocked(submitPartnershipInquiry).mockResolvedValue({
    status: "success",
    email: "mei@example.com",
  })
  const user = userEvent.setup()
  render(<PartnershipForm />)

  await user.type(screen.getByLabelText(/Your name/), "Mei Lin")
  await user.type(screen.getByLabelText(/Email/), "mei@example.com")
  await user.type(screen.getByLabelText(/Business or organization/), "Run club")
  await user.click(screen.getByLabelText("Sampling"))
  await user.click(screen.getByRole("button", { name: "Send" }))

  expect(await screen.findByTestId("partnership-success")).not.toHaveTextContent("newsletter")
  expect(vi.mocked(submitPartnershipInquiry).mock.calls[0][1].get("marketing_consent")).toBeNull()
})
