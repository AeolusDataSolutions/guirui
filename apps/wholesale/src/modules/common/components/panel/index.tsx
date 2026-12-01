import { clx } from "@medusajs/ui"
import type { ComponentProps } from "react"

export default function Container({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      {...props}
      className={clx("w-full border border-mist bg-paper px-6 py-4", className)}
    />
  )
}
