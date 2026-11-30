import { Spinner } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import type { ButtonHTMLAttributes } from "react"

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "transparent"
  size?: "small" | "base" | "large" | "xlarge"
  isLoading?: boolean
}

const variants = {
  primary: "btn-ink",
  secondary: "btn-secondary",
  transparent: "btn-plain",
}

export default function Button({
  children,
  className,
  variant = "primary",
  size = "base",
  isLoading,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={clx(variants[variant], size === "small" && "px-3", className)}
    >
      {isLoading && <Spinner aria-hidden="true" className="motion-safe:animate-spin" />}
      {children}
    </button>
  )
}
