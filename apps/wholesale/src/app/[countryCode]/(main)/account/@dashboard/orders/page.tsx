import { features } from "@/lib/features"
import { listApprovals } from "@/lib/data/approvals"
import { retrieveCompany } from "@/lib/data/companies"
import { retrieveCustomer } from "@/lib/data/customer"
import { listOrders } from "@/lib/data/orders"
import OrderOverview from "@/modules/account/components/order-overview"
import PendingCustomerApprovals from "@/modules/account/components/pending-customer-approvals"
import { ApprovalStatusType } from "@/types/approval"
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
    <div className="w-full" data-testid="orders-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-2 border-b border-mist pb-6">
        <h1 className="display text-storefront-section small:text-storefront-display">
          Orders
        </h1>
        <p className="mt-1 max-w-2xl font-sans text-sm leading-relaxed text-ink-soft">
          View your previous wholesale orders, delivery details, and payment
          records.
        </p>
      </div>
      <div className="flex flex-col gap-y-10">
        {approvals && (
          <section className="flex flex-col gap-y-4">
            <h2 className="editorial-heading text-storefront-mobile-heading">
              Pending approvals
            </h2>
            <PendingCustomerApprovals
              cartsWithApprovals={approvals.carts_with_approvals}
            />
          </section>
        )}
        <section className="flex flex-col gap-y-4">
          {approvals && (
            <h2 className="editorial-heading text-storefront-mobile-heading">
              Completed orders
            </h2>
          )}
          <OrderOverview orders={orders} />
        </section>
      </div>
    </div>
  )
}
