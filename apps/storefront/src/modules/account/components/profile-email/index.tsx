import type { HttpTypes } from "@medusajs/types"

export default function ProfileEmail({
  customer,
}: {
  customer: HttpTypes.StoreCustomer
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 text-sm" data-testid="account-email-editor">
      <span className="label-eyebrow">Email</span>
      <span className="font-medium text-ink [overflow-wrap:anywhere]" data-testid="current-info">
        {customer.email}
      </span>
      <p className="text-ink-soft">
        This email is used to sign in and can’t be changed here.
      </p>
    </div>
  )
}
