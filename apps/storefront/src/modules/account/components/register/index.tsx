"use client"

import { useActionState } from "react"
import Input from "@modules/common/components/input"
import { Eyebrow } from "@modules/common/components/label"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { signup } from "@lib/data/customer"
import { policyPaths } from "@lib/policies"
import { PostHogIdentify } from "@modules/layout/components/cookie-notice"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const Register = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(signup, null)

  return (
    <div
      className="max-w-md w-full flex flex-col"
      data-testid="register-page"
    >
      {message?.state === "success" && message.customer && (
        <PostHogIdentify person={message.customer} />
      )}
      <Eyebrow>Tea Circle</Eyebrow>
      <h1 className="display mt-2 mb-2 text-storefront-section small:text-storefront-display">
        Join the Guirui Tea Circle
      </h1>
      <p className="font-sans text-sm leading-relaxed text-ink-soft mb-6">
        Create a Guirui profile to manage your orders and subscriptions.
      </p>
      {message?.state === "verification_required" && (
        <div
          className="w-full mb-6 font-sans text-sm text-ink bg-paper-deep p-4"
          data-testid="register-verification-message"
        >
          We sent a verification link to <strong>{message.email}</strong>.
          Please check your inbox to verify your email, then sign in.
        </div>
      )}
      <form className="w-full flex flex-col" action={formAction}>
        <div className="flex flex-col w-full gap-y-4">
          <Input
            label="First name"
            name="first_name"
            required
            autoComplete="given-name"
            data-testid="first-name-input"
          />
          <Input
            label="Last name"
            name="last_name"
            required
            autoComplete="family-name"
            data-testid="last-name-input"
          />
          <Input
            label="Email"
            name="email"
            required
            type="email"
            autoComplete="email"
            data-testid="email-input"
          />
          <Input
            label="Phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            data-testid="phone-input"
          />
          <Input
            label="Password"
            name="password"
            required
            type="password"
            autoComplete="new-password"
            data-testid="password-input"
          />
        </div>
        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
          data-testid="register-error"
        />
        <span className="text-center font-sans text-xs text-ink-soft mt-5 leading-relaxed">
          By creating an account, you agree to Guirui Matcha&apos;s{" "}
          <LocalizedClientLink
            href={policyPaths.privacy}
            className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
          >
            Privacy
          </LocalizedClientLink>{" "}
          and{" "}
          <LocalizedClientLink
            href={policyPaths.terms}
            className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
          >
            Terms
          </LocalizedClientLink>
          .
        </span>
        <SubmitButton className="w-full mt-6" data-testid="register-button">
          Join
        </SubmitButton>
      </form>
      <span className="text-center font-sans text-xs text-ink-soft mt-6 pt-4 border-t border-mist">
        Already a member?{" "}
        <button
          type="button"
          onClick={() => setCurrentView(LOGIN_VIEW.SIGN_IN)}
          className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
        >
          Sign in
        </button>
        .
      </span>
    </div>
  )
}

export default Register
