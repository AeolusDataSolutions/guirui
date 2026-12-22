import { HttpTypes } from "@medusajs/types"

type MyInformationProps = {
  customer: HttpTypes.StoreCustomer
}

const ProfileEmail = ({ customer }: MyInformationProps) => {
  return (
    <div className="text-sm" data-testid="account-email-editor">
      <div className="flex min-w-0 flex-col gap-y-1">
        <span className="label-eyebrow">Email</span>
        <span className="font-sans text-sm font-medium text-ink [overflow-wrap:anywhere]" data-testid="current-info">
          {customer.email}
        </span>
      </div>
    </div>
  )
}

export default ProfileEmail
