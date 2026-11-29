"use client"

import { ChevronUpDown } from "@medusajs/icons"
import { clx } from "@modules/common/components/ui"
import { SelectHTMLAttributes, forwardRef, useId } from "react"

export type NativeSelectProps = {
  label?: string
  placeholder?: string
  errors?: Record<string, unknown>
  touched?: Record<string, unknown>
} & SelectHTMLAttributes<HTMLSelectElement>

const NativeSelect = forwardRef<HTMLSelectElement, NativeSelectProps>(
  (
    { label, placeholder = "Select...", className, children, id, errors: _errors, touched: _touched, ...props },
    ref
  ) => {
    const generatedId = useId()
    const selectId = id ?? generatedId

    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label htmlFor={selectId} className="text-sm font-medium text-ink">
            {label}
            {props.required && (
              <span aria-hidden="true" className="ml-0.5 text-ember">*</span>
            )}
          </label>
        )}
        <div className={clx("relative flex items-center", className)}>
          <select
            {...props}
            id={selectId}
            ref={ref}
            className="min-h-12 w-full appearance-none rounded-none border border-mist-strong bg-paper-light py-2.5 pl-3.5 pr-10 text-base text-ink transition-colors hover:border-ink/60 disabled:opacity-50"
          >
            <option disabled value="">{placeholder}</option>
            {children}
          </select>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-ink-soft">
            <ChevronUpDown />
          </span>
        </div>
      </div>
    )
  }
)

NativeSelect.displayName = "NativeSelect"

export default NativeSelect
