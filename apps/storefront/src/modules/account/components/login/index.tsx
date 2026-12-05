"use client"

import { login } from "@lib/data/customer"
import {
  clearRegisterPrefill,
  loadRegisterPrefill,
} from "@lib/util/register-prefill"
import { LOGIN_VIEW } from "@modules/account/login-view"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState, useEffect, useState } from "react"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const Login = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(login, null)
  const [email, setEmail] = useState("")

  useEffect(() => {
    const prefill = loadRegisterPrefill()
    if (prefill?.email) {
      setEmail(prefill.email)
    }
  }, [])

  useEffect(() => {
    if (message?.state === "success") {
      clearRegisterPrefill()
    }
  }, [message?.state])

  return (
    <div
      className="max-w-md w-full flex flex-col"
      data-testid="login-page"
    >
      <h1 className="display mt-2 mb-2 text-storefront-section small:text-storefront-display">
        Welcome back
      </h1>
      <p className="font-sans text-sm leading-relaxed text-ink-soft mb-7">
        Sign in to access an enhanced shopping experience.
      </p>
      {message?.state === "verification_required" && (
        <div
          className="w-full mb-6 font-sans text-sm text-ink bg-paper-deep p-4"
          data-testid="login-verification-message"
        >
          We sent a verification link to <strong>{message.email}</strong>.
          Please verify your email, then sign in.
        </div>
      )}
      <form className="w-full" action={formAction}>
        <div className="flex flex-col w-full gap-y-4">
          <Input
            label="Email"
            name="email"
            type="email"
            title="Enter a valid email address."
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            data-testid="email-input"
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            data-testid="password-input"
          />
        </div>
        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
          data-testid="login-error-message"
        />
        <SubmitButton data-testid="sign-in-button" className="w-full mt-6">
          Sign in
        </SubmitButton>
      </form>
      <span className="text-center font-sans text-xs text-ink-soft mt-5">
        <LocalizedClientLink
          href="/reset-password"
          className="underline underline-offset-4 hover:text-matcha transition-colors"
        >
          Forgot password?
        </LocalizedClientLink>
      </span>
      <span className="text-center font-sans text-xs text-ink-soft mt-4 pt-4 border-t border-mist">
        Not a member?{" "}
        <button
          type="button"
          onClick={() => setCurrentView(LOGIN_VIEW.REGISTER)}
          className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
          data-testid="register-button"
        >
          Join us
        </button>
        .
      </span>
    </div>
  )
}

export default Login
