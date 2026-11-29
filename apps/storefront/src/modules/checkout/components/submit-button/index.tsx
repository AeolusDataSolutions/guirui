"use client"

import { clx } from "@modules/common/components/ui"
import React from "react"
import { useFormStatus } from "react-dom"

export function SubmitButton({
  children,
  variant = "primary",
  size = "medium",
  className,
  "data-testid": dataTestId,
}: {
  children: React.ReactNode
  variant?: "primary" | "secondary" | "transparent" | null
  size?: "small" | "medium" | "large"
  className?: string
  "data-testid"?: string
}) {
  const { pending } = useFormStatus()

  const resolvedVariant = variant || "primary"

  return (
    <button
      type="submit"
      disabled={pending}
      className={clx(
        "inline-flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-label transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha",
        resolvedVariant === "primary" &&
          "bg-matcha text-paper-light border border-matcha hover:bg-matcha-dark hover:border-matcha-dark",
        resolvedVariant === "secondary" &&
          "bg-transparent text-ink border border-mist-strong hover:border-ink hover:bg-ink hover:text-paper-light",
        resolvedVariant === "transparent" &&
          "bg-transparent text-ink border border-transparent hover:bg-paper-deep",
        size === "small" && "min-h-[44px] px-4 py-2.5",
        size === "medium" && "min-h-[48px] px-6 py-3",
        size === "large" && "min-h-[48px] px-7 py-3.5",
        className
      )}
      data-testid={dataTestId}
    >
      {pending ? "Working…" : children}
    </button>
  )
}
