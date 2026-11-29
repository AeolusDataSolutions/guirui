"use client"

import { clx } from "@modules/common/components/ui"
import Eye from "@modules/common/icons/eye"
import EyeOff from "@modules/common/icons/eye-off"
import React, { useId, useState } from "react"

type InputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "size" | "placeholder"
> & {
  label: string
  errors?: Record<string, unknown>
  touched?: Record<string, unknown>
  name: string
  topLabel?: string
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    { type, name, label, touched: _touched, errors: _errors, required, topLabel, id, className, ...props },
    ref
  ) => {
    const generatedId = useId()
    const inputId = id ?? generatedId
    const [showPassword, setShowPassword] = useState(false)
    const isPassword = type === "password"

    return (
      <div className="flex w-full flex-col gap-1.5">
        {topLabel && <span className="label-eyebrow">{topLabel}</span>}
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {label}
          {required && <span aria-hidden="true" className="ml-0.5 text-ember">*</span>}
        </label>
        <div className="relative">
          <input
            {...props}
            id={inputId}
            type={isPassword && showPassword ? "text" : type}
            name={name}
            required={required}
            className={clx(
              "block min-h-12 w-full appearance-none rounded-none border border-mist-strong bg-paper-light px-3.5 py-2.5 text-base text-ink transition-colors hover:border-ink/60 disabled:opacity-50",
              isPassword && "pr-12",
              className
            )}
            ref={ref}
          />
          {isPassword && (
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((shown) => !shown)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-soft hover:text-ink"
            >
              {showPassword ? <Eye /> : <EyeOff />}
            </button>
          )}
        </div>
      </div>
    )
  }
)

Input.displayName = "Input"

export default Input
