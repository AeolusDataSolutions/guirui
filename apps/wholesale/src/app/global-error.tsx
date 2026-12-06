"use client"

import { captureException } from "@/lib/analytics/posthog"
import { useEffect } from "react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    captureException(
      error,
      error.digest ? { digest: error.digest } : undefined
    )
  }, [error])

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#F8F1EC] px-6 text-center text-[#34352A]">
        <h1 className="text-2xl font-normal">Something went wrong</h1>
        <p className="mt-2 max-w-md text-sm text-[#5B5C53]">
          An unexpected error occurred. Please try again.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 border border-[#34352A] px-5 py-2.5 text-sm hover:bg-[#34352A] hover:text-[#F8F1EC]"
        >
          Try again
        </button>
      </body>
    </html>
  )
}
