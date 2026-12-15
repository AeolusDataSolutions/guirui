"use client"

import { requestPasswordReset } from "@lib/data/password-reset"
import { HttpTypes } from "@medusajs/types"
import { useParams } from "next/navigation"
import React, { useActionState } from "react"

type MyInformationProps = {
  customer: HttpTypes.StoreCustomer
}

const ProfilePassword: React.FC<MyInformationProps> = ({ customer }) => {
  const params = useParams<{ countryCode?: string }>()
  const countryCode =
    typeof params?.countryCode === "string" ? params.countryCode : "us"
  const [state, formAction, pending] = useActionState(requestPasswordReset, null)

  return (
    <form
      action={formAction}
      className="w-full text-sm"
      data-testid="account-password-editor"
    >
      <input type="hidden" name="email" value={customer.email} />
      <input type="hidden" name="country_code" value={countryCode} />
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="label-eyebrow">Password</span>
          <span className="text-ink-soft" data-testid="current-info">
            We&apos;ll email a reset link to{" "}
            <span className="font-medium text-ink">{customer.email}</span>.
          </span>
        </div>
        <div>
          <button
            className="btn-secondary px-4 py-2 min-w-[92px] text-[11px]"
            type="submit"
            disabled={pending}
            data-testid="send-password-reset-button"
          >
            {pending
              ? "Sending..."
              : state?.state === "sent"
                ? "Resend link"
                : "Send reset link"}
          </button>
        </div>
      </div>

      {state?.state === "sent" && (
        <div
          role="status"
          className="bg-paper-deep font-sans text-xs px-3 py-2.5 mt-3 text-ink"
          data-testid="password-reset-sent"
        >
          We&apos;ve sent a password reset link to {customer.email}. Check your
          inbox to set a new password.
        </div>
      )}

      {state?.state === "error" && (
        <div
          role="alert"
          className="bg-ember-tint font-sans text-xs px-3 py-2.5 mt-3 text-ember"
          data-testid="password-reset-error"
        >
          {state.error}
        </div>
      )}
    </form>
  )
}

export default ProfilePassword
