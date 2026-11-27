import { features } from "@/lib/features"
import { listApprovals } from "@/lib/data/approvals"
import { retrieveCompany } from "@/lib/data/companies"
import { retrieveCustomer } from "@/lib/data/customer"
import { listOrders } from "@/lib/data/orders"
import OrderOverview from "@/modules/account/components/order-overview"
import PendingCustomerApprovals from "@/modules/account/components/pending-customer-approvals"
import { ApprovalStatusType } from "@/types/approval"
import { Heading } from "@medusajs/ui"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Orders",
  description: "Overview of your previous orders.",
}

export default async function Orders() {
  const customer = features.approvals ? await retrieveCustomer() : null
  const orders = await listOrders()

  const companyId = customer?.employee?.company_id
  const company = companyId ? await retrieveCompany(companyId) : null
  const approvalSettings = company?.approval_settings

  const approval_required =
    approvalSettings?.requires_admin_approval ||
    approvalSettings?.requires_sales_manager_approval

  const approvals = approval_required
    ? await listApprovals({ status: ApprovalStatusType.PENDING })
    : null

  return (
    <div
      className="w-full flex flex-col gap-y-4"
      data-testid="orders-page-wrapper"
    >
      <div className="mb-4">
        <Heading>Orders</Heading>
      </div>
      {approvals && (
        <div>
          <Heading level="h2" className="text-neutral-700 mb-4">
            Pending Approvals
          </Heading>

          <PendingCustomerApprovals
            cartsWithApprovals={approvals.carts_with_approvals}
          />
        </div>
      )}
      <div>
        <Heading level="h2" className="text-neutral-700 mb-4">
          Completed Orders
        </Heading>

        <OrderOverview orders={orders} />
      </div>
    </div>
  )
}
