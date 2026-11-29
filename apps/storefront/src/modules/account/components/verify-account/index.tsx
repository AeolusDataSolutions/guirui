"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { confirmEmailVerification } from "@lib/data/customer"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type VerificationState = "verifying" | "success" | "error"

const VerifyAccount = () => {
  const searchParams = useSearchParams()
  const token = searchParams.get("token")
  const [state, setState] = useState<VerificationState>("verifying")
  // Guard against the effect running twice in React Strict Mode, which would
  // consume the single-use token before the customer sees the result.
  const confirmed = useRef(false)

  useEffect(() => {
    if (confirmed.current) {
      return
    }
    confirmed.current = true

    if (!token) {
      setState("error")
      return
    }

    confirmEmailVerification(token).then(({ success }) =>
      setState(success ? "success" : "error")
    )
  }, [token])

  return (
    <div
      className="bg-paper-light border border-mist p-7 small:p-10 max-w-md w-full flex flex-col items-center text-center gap-y-4"
      data-testid="verify-account-page"
    >
      <Eyebrow>Verification</Eyebrow>
      <h1 className="editorial-heading text-3xl">Email verification</h1>

      {state === "verifying" && (
        <p className="font-sans text-sm text-ink-soft">
          Verifying your email...
        </p>
      )}

      {state === "success" && (
        <>
          <p className="w-full font-sans text-sm text-ink bg-matcha-pale border border-matcha/30 p-4">
            Your email is verified. You can now sign in to your account.
          </p>
          <LocalizedClientLink href="/account" className="btn-matcha mt-2">
            Go to sign in
          </LocalizedClientLink>
        </>
      )}

      {state === "error" && (
        <>
          <p
            role="alert"
            className="w-full font-sans text-sm text-ember bg-ember/10 border border-ember/30 p-4"
          >
            This verification link is invalid or has expired. Sign in to receive
            a new verification email.
          </p>
          <LocalizedClientLink href="/account" className="btn-outline mt-2">
            Go to sign in
          </LocalizedClientLink>
        </>
      )}
    </div>
  )
}

export default VerifyAccount
