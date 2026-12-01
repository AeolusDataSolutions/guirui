import { clx } from "@medusajs/ui"
import type { ComponentProps } from "react"

/** Quiet status label: small text inside a hairline outline. */
export default function Tag({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      {...props}
      className={clx(
        "inline-flex items-center whitespace-nowrap border border-mist px-2 py-0.5 text-xs leading-5 text-ink-muted",
        className
      )}
    />
  )
}
