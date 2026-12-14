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
  const customer = await retrieveCustomer().catch(() => null)
  if (!customer) {
    return null
  }

  const orders = (await listOrders().catch(() => [])) ?? []

  const companyId = features.approvals
    ? customer.employee?.company_id
    : undefined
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
          <Heading level="h2" className="text-ink mb-4">
            Pending approvals
          </Heading>

          <PendingCustomerApprovals
            cartsWithApprovals={approvals.carts_with_approvals}
          />
        </div>
      )}
      <div>
        <Heading level="h2" className="text-ink mb-4">
          Completed orders
        </Heading>

        <OrderOverview orders={orders} />
      </div>
    </div>
  )
}
