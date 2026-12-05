"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import Input from "@modules/common/components/input"
import { LOGIN_VIEW } from "@modules/account/login-view"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { signup } from "@lib/data/customer"
import { policyPaths } from "@lib/policies"
import {
  clearRegisterPrefill,
  loadRegisterPrefill,
  type RegisterAddressPrefill,
} from "@lib/util/register-prefill"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const Register = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(signup, null)
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [savedAddress, setSavedAddress] =
    useState<RegisterAddressPrefill | null>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const prefill = loadRegisterPrefill()
    if (!prefill) {
      return
    }

    setFirstName(prefill.first_name ?? "")
    setLastName(prefill.last_name ?? "")
    setEmail(prefill.email ?? "")
    setPhone(prefill.phone ?? "")
    setSavedAddress(prefill.address ?? null)

    if (prefill.first_name && prefill.last_name && prefill.email) {
      passwordRef.current?.focus()
    }
  }, [])

  useEffect(() => {
    if (
      message?.state === "verification_required" ||
      message?.state === "success"
    ) {
      clearRegisterPrefill()
    }
  }, [message?.state])

  return (
    <div
      className="max-w-md w-full flex flex-col"
      data-testid="register-page"
    >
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
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            data-testid="first-name-input"
          />
          <Input
            label="Last name"
            name="last_name"
            required
            autoComplete="family-name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            data-testid="last-name-input"
          />
          <Input
            label="Email"
            name="email"
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            data-testid="email-input"
          />
          <Input
            label="Phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            data-testid="phone-input"
          />
          <Input
            ref={passwordRef}
            label="Password"
            name="password"
            required
            type="password"
            autoComplete="new-password"
            data-testid="password-input"
          />
        </div>
        {savedAddress && (
          <>
            <input
              type="hidden"
              name="address_first_name"
              value={savedAddress.first_name ?? ""}
            />
            <input
              type="hidden"
              name="address_last_name"
              value={savedAddress.last_name ?? ""}
            />
            <input
              type="hidden"
              name="address_company"
              value={savedAddress.company ?? ""}
            />
            <input
              type="hidden"
              name="address_1"
              value={savedAddress.address_1}
            />
            <input
              type="hidden"
              name="address_2"
              value={savedAddress.address_2 ?? ""}
            />
            <input
              type="hidden"
              name="address_city"
              value={savedAddress.city}
            />
            <input
              type="hidden"
              name="address_postal_code"
              value={savedAddress.postal_code ?? ""}
            />
            <input
              type="hidden"
              name="address_province"
              value={savedAddress.province ?? ""}
            />
            <input
              type="hidden"
              name="address_country_code"
              value={savedAddress.country_code}
            />
            <input
              type="hidden"
              name="address_phone"
              value={savedAddress.phone ?? ""}
            />
          </>
        )}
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
