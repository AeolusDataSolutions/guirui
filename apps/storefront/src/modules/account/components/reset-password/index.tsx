"use client"

import { useActionState, useState } from "react"

import {
  completePasswordReset,
  requestPasswordReset,
} from "@lib/data/password-reset"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { emailFromResetToken } from "./validation"

type Props = {
  token: string | null
  countryCode: string
}

const ResetPasswordForm = ({ token, countryCode }: Props) => {
  return token ? (
    <NewPasswordForm token={token} />
  ) : (
    <RequestResetForm countryCode={countryCode} />
  )
}

const RequestResetForm = ({ countryCode }: { countryCode: string }) => {
  const [message, formAction] = useActionState(requestPasswordReset, null)

  return (
    <div
      className="bg-paper-light border border-mist p-7 small:p-10 max-w-md w-full flex flex-col"
      data-testid="reset-password-request"
    >
      <Eyebrow>Account Recovery</Eyebrow>
      <h1 className="editorial-heading text-3xl small:text-4xl mt-2 mb-3">
        Reset your password
      </h1>
      {message?.state === "sent" ? (
        <p
          className="font-sans text-sm leading-relaxed text-ink bg-matcha-pale border border-matcha/30 p-4"
          role="status"
        >
          If an account exists for that email, we&apos;ve sent a reset link. It
          can take a few minutes to arrive, and it may be in your spam folder.
        </p>
      ) : (
        <>
          <p className="font-sans text-sm leading-relaxed text-ink-soft mb-7">
            Enter the email you use for your account and we&apos;ll send you a
            link to choose a new password.
          </p>
          <form className="w-full flex flex-col" action={formAction}>
            <input type="hidden" name="country_code" value={countryCode} />
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={
                message?.state === "error" ? (message.email ?? "") : ""
              }
              required
              data-testid="reset-email-input"
            />
            <ErrorMessage
              error={message?.state === "error" ? message.error : null}
              data-testid="reset-request-error"
            />
            <SubmitButton
              className="w-full mt-6"
              data-testid="reset-request-button"
            >
              Send reset link
            </SubmitButton>
          </form>
        </>
      )}
      <span className="text-center font-sans text-xs text-ink-soft mt-6 pt-4 border-t border-mist">
        Remembered it?{" "}
        <LocalizedClientLink
          href="/account"
          className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
        >
          Sign in
        </LocalizedClientLink>
      </span>
    </div>
  )
}

const NewPasswordForm = ({ token }: { token: string }) => {
  const [message, formAction] = useActionState(completePasswordReset, null)
  const [prefillEmail] = useState(() => emailFromResetToken(token))

  if (message?.state === "updated") {
    return (
      <div
        className="bg-paper-light border border-mist p-7 small:p-10 max-w-md w-full flex flex-col gap-4"
        data-testid="reset-password-done"
      >
        <Eyebrow>Account Recovery</Eyebrow>
        <h1 className="editorial-heading text-3xl">Password updated</h1>
        <p
          className="font-sans text-sm leading-relaxed text-ink bg-matcha-pale border border-matcha/30 p-4"
          role="status"
        >
          Your new password is saved. Sign in with it to see your orders.
        </p>
        <LocalizedClientLink href="/account" className="btn-matcha w-fit mt-2">
          Go to sign in
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div
      className="bg-paper-light border border-mist p-7 small:p-10 max-w-md w-full flex flex-col"
      data-testid="reset-password-new"
    >
      <Eyebrow>Account Recovery</Eyebrow>
      <h1 className="editorial-heading text-3xl mt-2 mb-3">
        Choose a new password
      </h1>
      <p className="font-sans text-sm leading-relaxed text-ink-soft mb-7">
        Use at least 8 characters. Confirm that the email below is the one on
        your account.
      </p>
      <form className="w-full flex flex-col" action={formAction}>
        <input type="hidden" name="token" value={token} />
        <div className="flex flex-col w-full gap-y-3">
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={
              (message?.state === "error" && message.email) || prefillEmail
            }
            required
            data-testid="reset-new-email-input"
          />
          <Input
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            data-testid="reset-new-password-input"
          />
          <Input
            label="Confirm new password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            data-testid="reset-confirm-password-input"
          />
        </div>
        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
          data-testid="reset-new-error"
        />
        <SubmitButton className="w-full mt-6" data-testid="reset-new-button">
          Save new password
        </SubmitButton>
      </form>
    </div>
  )
}

export default ResetPasswordForm
