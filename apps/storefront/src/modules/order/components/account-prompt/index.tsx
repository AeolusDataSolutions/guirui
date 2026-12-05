"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  type RegisterPrefill,
  saveRegisterPrefill,
} from "@lib/util/register-prefill"

/**
 * Shown to guests only. The caller decides guest vs signed-in from the session
 * (retrieveCustomer), not from order.customer_id, which Medusa sets on guest orders.
 */
const AccountPrompt = ({
  guest,
  prefill = null,
}: {
  guest: boolean
  prefill?: RegisterPrefill | null
}) => {
  if (!guest) {
    return null
  }

  return (
    <section
      className="bg-paper-deep p-5 small:p-6 flex flex-col gap-y-3"
      data-testid="account-prompt"
    >
      <p className="font-sans text-sm text-ink-soft leading-relaxed">
        Create an account to track this order, start returns and write reviews
        in one place.
      </p>
      <LocalizedClientLink
        href="/account?view=register"
        className="btn-secondary w-fit"
        data-testid="account-prompt-link"
        onClick={() => {
          if (prefill) {
            saveRegisterPrefill(prefill)
          }
        }}
      >
        Create an account to track this order
      </LocalizedClientLink>
    </section>
  )
}

export default AccountPrompt
