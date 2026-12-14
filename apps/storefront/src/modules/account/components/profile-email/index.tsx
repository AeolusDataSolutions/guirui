import { HttpTypes } from "@medusajs/types"

type MyInformationProps = {
  customer: HttpTypes.StoreCustomer
}

const ProfileEmail = ({ customer }: MyInformationProps) => {
  return (
    <div className="text-sm" data-testid="account-email-editor">
      <div className="flex flex-col gap-y-1">
        <span className="label-eyebrow">Email</span>
        <span className="font-sans text-sm font-medium text-ink">
          {customer.email}
        </span>
      </div>
    </div>
  )
}

export default ProfileEmail
