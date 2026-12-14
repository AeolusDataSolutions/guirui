import { features } from "@/lib/features"
import { retrieveCompany } from "@/lib/data/companies"
import { retrieveCustomer } from "@/lib/data/customer"
import { listRegions } from "@/lib/data/regions"
import ApprovalSettingsCard from "@/modules/account/components/approval-settings-card"
import CompanyCard from "@/modules/account/components/company-card"
import EmployeesCard from "@/modules/account/components/employees-card"
import InviteEmployeeCard from "@/modules/account/components/invite-employee-card"
import { notFound } from "next/navigation"

export default async function Company() {
  const customer = await retrieveCustomer()
  const regions = await listRegions()

  if (!customer || !customer?.employee?.company) return notFound()

  const company = await retrieveCompany(customer.employee.company.id)

  return (
    <div className="w-full" data-testid="company-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-2 border-b border-mist pb-6">
        <h1 className="display text-storefront-section small:text-storefront-display">
          Company
        </h1>
        <p className="mt-1 max-w-2xl font-sans text-sm leading-relaxed text-ink-soft">
          Review and manage your wholesale business details, billing address,
          and trade account settings.
        </p>
      </div>
      <div className="flex flex-col gap-y-10">
        <section className="flex flex-col gap-y-4">
          <h2 className="editorial-heading text-storefront-mobile-heading">
            Company details
          </h2>
          <CompanyCard company={company} regions={regions} />
        </section>
        {features.approvals && (
          <section className="flex flex-col gap-y-4">
            <h2 className="editorial-heading text-storefront-mobile-heading">
              Approval settings
            </h2>
            <ApprovalSettingsCard company={company} customer={customer} />
          </section>
        )}
        {features.employeeInvites && (
          <section className="flex flex-col gap-y-4">
            <h2 className="editorial-heading text-storefront-mobile-heading">
              Employees
            </h2>
            <EmployeesCard company={company} />
          </section>
        )}
        {features.employeeInvites && (
          <section className="flex flex-col gap-y-4">
            <h2 className="editorial-heading text-storefront-mobile-heading">
              Invite employees
            </h2>
            <InviteEmployeeCard company={company} />
          </section>
        )}
      </div>
    </div>
  )
}
