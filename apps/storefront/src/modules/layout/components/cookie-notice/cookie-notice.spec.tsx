import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import CookieNotice from "./index"

const LINE = "No tracking cookies here, only matcha and wholesomeness."
const STORAGE_KEY = "guirui-cookie-notice"

const { usePathnameMock } = vi.hoisted(() => ({
  usePathnameMock: vi.fn(() => "/us"),
}))

vi.mock("next/navigation", () => ({
  usePathname: usePathnameMock,
}))

const region = () => screen.queryByRole("region", { name: "Cookie notice" })

describe("CookieNotice", () => {
  beforeEach(() => {
    localStorage.clear()
    usePathnameMock.mockReturnValue("/us")
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("shows the line and an acknowledge button on a first visit", () => {
    render(<CookieNotice />)

    expect(region()).toBeInTheDocument()
    expect(screen.getByText(LINE)).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Acknowledge" })
    ).toBeInTheDocument()
  })

  it("stays hidden once acknowledged", () => {
    localStorage.setItem(STORAGE_KEY, "1")

    render(<CookieNotice />)

    expect(region()).toBeNull()
  })

  it("shows again when the stored value is not acknowledged", () => {
    localStorage.setItem(STORAGE_KEY, "yes")

    render(<CookieNotice />)

    expect(region()).toBeInTheDocument()
  })

  it("hides and remembers the acknowledgement", async () => {
    const user = userEvent.setup()
    render(<CookieNotice />)

    await user.click(screen.getByRole("button", { name: "Acknowledge" }))

    expect(screen.queryByText(LINE)).toBeNull()
    expect(localStorage.getItem(STORAGE_KEY)).toBe("1")
  })

  it("sets no cookies", async () => {
    const user = userEvent.setup()
    render(<CookieNotice />)

    await user.click(screen.getByRole("button", { name: "Acknowledge" }))

    expect(document.cookie).toBe("")
  })

  it("can be acknowledged from the keyboard", async () => {
    const user = userEvent.setup()
    render(<CookieNotice />)

    await user.tab()
    await user.keyboard("{Enter}")

    expect(screen.queryByText(LINE)).toBeNull()
  })

  it("still works when storage is blocked", async () => {
    const user = userEvent.setup()
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked")
    })
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage blocked")
    })
    render(<CookieNotice />)

    await user.click(screen.getByRole("button", { name: "Acknowledge" }))

    expect(screen.queryByText(LINE)).toBeNull()
  })

  it("clears the mobile bar on product pages", () => {
    usePathnameMock.mockReturnValue("/us/products/01-mist-matcha")

    render(<CookieNotice />)

    expect(region()).toHaveClass("bottom-32")
  })

  it("fades only under motion-safe", () => {
    render(<CookieNotice />)

    expect(region()).toHaveClass("motion-safe:transition-opacity")
    expect(region()).toHaveClass("motion-safe:duration-300")
  })
})
