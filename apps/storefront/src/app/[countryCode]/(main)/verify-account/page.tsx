import { Metadata } from "next"
import { Suspense } from "react"

import VerifyAccount from "@modules/account/components/verify-account"

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Verify your email address to complete your registration.",
  robots: { index: false, follow: false },
}

export default function VerifyAccountPage() {
  return (
    <div className="bg-paper w-full flex justify-center px-6 py-12 small:py-20">
      <Suspense
        fallback={
          <p className="font-sans text-sm text-ink-soft">
            Verifying your email...
          </p>
        }
      >
        <VerifyAccount />
      </Suspense>
    </div>
  )
}
