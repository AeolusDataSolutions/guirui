"use client"

import { ChevronUpDown } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import { SelectHTMLAttributes, forwardRef } from "react"

export type NativeSelectProps = {
  placeholder?: string
  errors?: Record<string, unknown>
  touched?: Record<string, unknown>
} & SelectHTMLAttributes<HTMLSelectElement>

const NativeSelect = forwardRef<HTMLSelectElement, NativeSelectProps>(
  (
    { placeholder = "Select...", className, children, errors: _errors, touched: _touched, ...props },
    ref
  ) => (
    <div className={clx("relative flex items-center", className)}>
      <select
        {...props}
        ref={ref}
        className="storefront-field w-full appearance-none pl-3.5 pr-10 text-base disabled:opacity-50"
      >
        <option disabled value="">{placeholder}</option>
        {children}
      </select>
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-ink-muted">
        <ChevronUpDown />
      </span>
    </div>
  )
)

NativeSelect.displayName = "NativeSelect"

export default NativeSelect
