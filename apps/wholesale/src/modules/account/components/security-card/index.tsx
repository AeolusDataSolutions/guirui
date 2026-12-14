"use client"

import { requestPasswordReset } from "@/lib/data/password-reset"
import Button from "@/modules/common/components/button"
import Container from "@/modules/common/components/panel"
import { B2BCustomer } from "@/types"
import { Text } from "@medusajs/ui"
import { useParams } from "next/navigation"
import { useActionState } from "react"

const SecurityCard = ({ customer }: { customer: B2BCustomer }) => {
  const params = useParams<{ countryCode?: string }>()
  const countryCode =
    typeof params?.countryCode === "string" ? params.countryCode : "us"
  const [state, formAction, pending] = useActionState(requestPasswordReset, null)

  return (
    <div className="h-fit">
      <Container className="p-0 overflow-hidden">
        <form action={formAction} data-testid="wholesale-security-form">
          <input type="hidden" name="email" value={customer.email} />
          <input type="hidden" name="country_code" value={countryCode} />
          <div className="flex flex-col gap-y-2 border-b border-mist p-4">
            <Text className="font-medium text-ink">Password</Text>
            <Text className="text-ink-muted">
              We&apos;ll email a password reset link to{" "}
              <span className="text-ink">{customer.email}</span>.
            </Text>
            {state?.state === "sent" && (
              <p
                role="status"
                className="mt-1 text-sm text-ink"
                data-testid="password-reset-sent"
              >
                Reset link sent to {customer.email}. Check your inbox to choose
                a new password.
              </p>
            )}
            {state?.state === "error" && (
              <p
                role="alert"
                className="mt-1 text-sm text-ember"
                data-testid="password-reset-error"
              >
                Could not send a password reset link. Please try again.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 bg-paper-deep p-4">
            <Button
              type="submit"
              variant="secondary"
              isLoading={pending}
              disabled={pending}
              data-testid="send-password-reset-button"
            >
              {state?.state === "sent" ? "Resend reset link" : "Send reset link"}
            </Button>
          </div>
        </form>
      </Container>
    </div>
  )
}

export default SecurityCard
