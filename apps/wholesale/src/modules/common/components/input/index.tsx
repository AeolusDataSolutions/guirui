"use client"

import { clx } from "@medusajs/ui"
import Eye from "@/modules/common/icons/eye"
import EyeOff from "@/modules/common/icons/eye-off"
import { useTranslations } from "next-intl"
import { forwardRef, useId, useState, type InputHTMLAttributes } from "react"

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "placeholder"> & {
  label: string
  errors?: Record<string, unknown>
  touched?: Record<string, unknown>
  name: string
  topLabel?: string
  colSpan?: 1 | 2
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      type,
      name,
      label,
      touched: _touched,
      errors: _errors,
      required,
      topLabel,
      colSpan: _colSpan,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const generatedId = useId()
    const inputId = id ?? generatedId
    const t = useTranslations("Layout")
    const [showPassword, setShowPassword] = useState(false)
    const isPassword = type === "password"

    return (
      <div className="flex w-full flex-col gap-1.5">
        {topLabel && <span className="label-eyebrow">{topLabel}</span>}
        <label htmlFor={inputId} className="label-eyebrow">
          {label}
          {required && <span aria-hidden="true" className="ml-0.5 text-ember">*</span>}
        </label>
        <div className="relative">
          <input
            {...props}
            ref={ref}
            id={inputId}
            name={name}
            type={isPassword && showPassword ? "text" : type}
            required={required}
            className={clx(
              "storefront-field block w-full px-3.5 text-base disabled:opacity-50",
              isPassword && "pr-12",
              className
            )}
          />
          {isPassword && (
            <button
              type="button"
              aria-label={t(showPassword ? "hidePassword" : "showPassword")}
              onClick={() => setShowPassword((shown) => !shown)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-muted hover:text-ink"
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
