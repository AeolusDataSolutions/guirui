import { features } from "@/lib/features"
import { listApprovals } from "@/lib/data/approvals"
import { hasStandingOrders } from "@/lib/data/standing-orders"
import { standingOrdersEnabled } from "@/lib/util/standing-order"
import AccountNav from "@/modules/account/components/account-nav"
import { B2BCustomer } from "@/types"
import { ApprovalStatusType, ApprovalType } from "@/types/approval"
import React from "react"

interface AccountLayoutProps {
  customer: B2BCustomer | null
  children: React.ReactNode
}

const AccountLayout: React.FC<AccountLayoutProps> = async ({
  customer,
  children,
}) => {
  const approvals =
    features.approvals && customer?.employee?.is_admin
      ? await listApprovals({
          type: ApprovalType.ADMIN,
          status: ApprovalStatusType.PENDING,
        })
      : null

  // Kept for a buyer who has one even with the switch off, so they can cancel it.
  const showStandingOrders = customer
    ? standingOrdersEnabled() || (await hasStandingOrders())
    : false

  const numPendingApprovals = approvals?.carts_with_approvals?.length ?? 0

  return (
    <div className="flex-1 small:py-12 bg-paper" data-testid="account-page">
      <div className="flex-1 content-container h-full max-w-7xl mx-auto flex flex-col">
        <div className="grid grid-cols-1  small:grid-cols-[240px_1fr] py-12">
          <div>
            {customer && (
              <AccountNav
                customer={customer}
                numPendingApprovals={numPendingApprovals}
                showStandingOrders={showStandingOrders}
              />
            )}
          </div>
          <div className="flex-1">{children}</div>
        </div>
      </div>
    </div>
  )
}

export default AccountLayout
