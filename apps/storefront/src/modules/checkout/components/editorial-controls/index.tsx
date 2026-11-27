"use client"

import { CheckCircleSolid } from "@medusajs/icons"
import { clx } from "@modules/common/components/ui"
import React, { forwardRef, useId } from "react"

type EditorialCheckboxProps = {
  checked?: boolean
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void
  label: string
  name?: string
  required?: boolean
  align?: "center" | "start"
  className?: string
  "data-testid"?: string
}

export const EditorialCheckbox: React.FC<EditorialCheckboxProps> = ({
  checked = true,
  onChange,
  label,
  name,
  required,
  align = "center",
  className,
  "data-testid": dataTestId,
}) => {
  const id = useId()

  return (
    <label
      htmlFor={id}
      className={clx(
        "inline-flex gap-3 min-h-[44px] cursor-pointer font-sans text-sm text-ink select-none py-1",
        align === "start" ? "items-start" : "items-center",
        className
      )}
    >
      <input
        id={id}
        type="checkbox"
        name={name}
        checked={checked}
        required={required}
        onChange={onChange}
        data-testid={dataTestId}
        className={clx(
          "h-5 w-5 shrink-0 accent-matcha border border-mist-strong rounded-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha",
          align === "start" && "mt-0.5"
        )}
      />
      <span className="leading-snug">{label}</span>
    </label>
  )
}

/** Purely visual radio indicator for use inside HeadlessUI Radio / Listbox.Option. */
export const EditorialRadioDot = ({
  checked,
  "data-testid": dataTestId,
}: {
  checked: boolean
  "data-testid"?: string
}) => (
  <span
    aria-hidden="true"
    data-state={checked ? "checked" : "unchecked"}
    data-testid={dataTestId}
    className={clx(
      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
      checked
        ? "border-matcha bg-matcha"
        : "border-mist-strong bg-paper-light"
    )}
  >
    {checked && <span className="h-1.5 w-1.5 rounded-full bg-paper-light" />}
  </span>
)

export const EditorialDivider = ({ className }: { className?: string }) => (
  <div className={clx("h-px w-full bg-mist", className)} />
)

export type EditorialButtonProps =
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "secondary" | "transparent"
    size?: "small" | "medium" | "large"
    isLoading?: boolean
    "data-testid"?: string
  }

export const EditorialButton = forwardRef<
  HTMLButtonElement,
  EditorialButtonProps
>(
  (
    {
      type = "button",
      variant = "primary",
      size = "medium",
      isLoading = false,
      disabled,
      className,
      children,
      ...props
    },
    ref
  ) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      className={clx(
        "inline-flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-label transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha",
        variant === "primary" &&
          "bg-matcha text-paper-light border border-matcha hover:bg-matcha-dark hover:border-matcha-dark",
        variant === "secondary" &&
          "bg-transparent text-ink border border-mist-strong hover:border-ink hover:bg-ink hover:text-paper-light",
        variant === "transparent" &&
          "bg-transparent text-ink border border-transparent hover:bg-paper-deep",
        size === "small" && "min-h-[44px] px-4 py-2.5",
        size === "medium" && "min-h-[48px] px-6 py-3",
        size === "large" && "min-h-[48px] px-7 py-3.5",
        className
      )}
      {...props}
    >
      {isLoading ? "Working…" : children}
    </button>
  )
)

EditorialButton.displayName = "EditorialButton"

export const EditorialStepHeader = ({
  title,
  isComplete = false,
  isInactive = false,
  onEdit,
  editTestId,
  showEdit = false,
}: {
  title: string
  isComplete?: boolean
  isInactive?: boolean
  onEdit?: () => void
  editTestId?: string
  showEdit?: boolean
}) => (
  <div className="flex flex-row items-center justify-between gap-4 mb-6">
    <h2
      className={clx(
        "editorial-heading font-serif flex flex-row text-2xl small:text-3xl gap-x-2.5 items-center text-ink",
        isInactive && "opacity-50 pointer-events-none select-none"
      )}
    >
      <span>{title}</span>
      {isComplete && (
        <CheckCircleSolid
          className="text-matcha shrink-0"
          aria-hidden="true"
        />
      )}
    </h2>
    {showEdit && onEdit && (
      <button
        type="button"
        onClick={onEdit}
        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-3 -mr-3 font-mono text-xs uppercase tracking-label text-matcha hover:text-matcha-dark underline underline-offset-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha"
        data-testid={editTestId}
      >
        Edit
      </button>
    )}
  </div>
)
