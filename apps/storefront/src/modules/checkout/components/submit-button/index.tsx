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
        resolvedVariant === "primary" && "btn-ink",
        resolvedVariant === "secondary" && "btn-secondary",
        resolvedVariant === "transparent" && "btn-plain",
        size === "small" && "px-4",
        size === "large" && "px-7",
        className
      )}
      data-testid={dataTestId}
    >
      {pending ? "Working…" : children}
    </button>
  )
}
