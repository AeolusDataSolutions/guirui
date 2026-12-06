import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import React from "react"
import { afterEach, vi } from "vitest"

afterEach(() => {
  cleanup()
})

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    sizes,
    className,
  }: {
    src: string
    alt: string
    sizes?: string
    className?: string
  }) => React.createElement("img", { src, alt, sizes, className }),
}))

vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: "us" }),
  usePathname: () => "/us",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}))

vi.mock("next/font/local", () => ({
  default: (options?: { variable?: string }) => ({
    className: "mock-font",
    variable: options?.variable ?? "--mock-font",
    style: { fontFamily: "mock-font" },
  }),
}))
