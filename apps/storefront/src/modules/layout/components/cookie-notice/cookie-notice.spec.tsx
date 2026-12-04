import { setShippingNudgeVisible } from "@lib/util/shipping-nudge"
import { act, render, screen } from "@testing-library/react"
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
    sessionStorage.clear()
    setShippingNudgeVisible(false)
    usePathnameMock.mockReturnValue("/us")
  })

  afterEach(() => {
    setShippingNudgeVisible(false)
    vi.restoreAllMocks()
  })

  it("shows the line and an acknowledge button on a first visit", () => {
    render(<CookieNotice />)

    expect(region()).toBeInTheDocument()
    expect(screen.getByText(LINE)).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Got it" })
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

    await user.click(screen.getByRole("button", { name: "Got it" }))

    expect(screen.queryByText(LINE)).toBeNull()
    expect(localStorage.getItem(STORAGE_KEY)).toBe("1")
  })

  it("hides when acknowledged in another tab or restored from bfcache", () => {
    render(<CookieNotice />)
    expect(region()).toBeInTheDocument()

    localStorage.setItem(STORAGE_KEY, "1")
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: STORAGE_KEY, newValue: "1" })
      )
    })

    expect(region()).toBeNull()

    render(<CookieNotice />)
    localStorage.setItem(STORAGE_KEY, "1")
    act(() => {
      window.dispatchEvent(new Event("pageshow"))
    })

    expect(region()).toBeNull()
  })

  it("sets no cookies", async () => {
    const user = userEvent.setup()
    render(<CookieNotice />)

    await user.click(screen.getByRole("button", { name: "Got it" }))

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

    await user.click(screen.getByRole("button", { name: "Got it" }))

    expect(screen.queryByText(LINE)).toBeNull()
  })

  it("clears the mobile bar on product pages", () => {
    usePathnameMock.mockReturnValue("/us/products/01-mist-matcha")

    render(<CookieNotice />)

    expect(region()).toHaveClass("bottom-32")
  })

  it("hides on mobile only while the shipping nudge is open", () => {
    render(<CookieNotice />)

    expect(region()).toHaveClass("flex")
    expect(region()).not.toHaveClass("hidden")
    expect(region()).toHaveClass("small:bottom-6")

    act(() => {
      setShippingNudgeVisible(true)
    })

    expect(region()).toHaveClass("hidden")
    expect(region()).toHaveClass("small:flex")
    expect(region()).toHaveClass("small:bottom-20")
    expect(region()).not.toHaveClass("small:bottom-6")

    act(() => {
      setShippingNudgeVisible(false)
    })

    expect(region()).toHaveClass("flex")
    expect(region()).not.toHaveClass("hidden")
  })

  it("fades only under motion-safe", () => {
    render(<CookieNotice />)

    expect(region()).toHaveClass("motion-safe:transition-[opacity,transform]")
    expect(region()).toHaveClass("motion-safe:duration-300")
  })
})
