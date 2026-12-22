import { features } from "@/lib/features"
import { retrieveCompany } from "@/lib/data/companies"
import { retrieveCustomer } from "@/lib/data/customer"
import { listRegions } from "@/lib/data/regions"
import AddressBook from "@/modules/account/components/address-book"
import ApprovalSettingsCard from "@/modules/account/components/approval-settings-card"
import CompanyCard from "@/modules/account/components/company-card"
import EmployeesCard from "@/modules/account/components/employees-card"
import InviteEmployeeCard from "@/modules/account/components/invite-employee-card"
import { Heading } from "@medusajs/ui"
import { notFound } from "next/navigation"

export default async function Company({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const [{ countryCode }, customer, regions] = await Promise.all([
    params,
    retrieveCustomer(),
    listRegions(),
  ])

  if (!customer || !customer?.employee?.company) return notFound()

  const company = await retrieveCompany(customer.employee.company.id)

  return (
    <div className="w-full">
      <div className="mb-8 flex flex-col gap-y-4">
        <Heading level="h2" className="text-lg text-ink">
          Company details
        </Heading>
        <CompanyCard
          company={company}
          regions={regions}
          defaultCountry={countryCode}
          canEdit={customer.employee.is_admin === true}
        />
      </div>
      <section className="mb-8 flex flex-col gap-4">
        <Heading level="h2" className="text-lg text-ink">
          Shipping addresses
        </Heading>
        <p className="text-sm text-ink-muted">
          These addresses are available at checkout for your account. Editing
          them won’t change the company address.
        </p>
        <AddressBook
          customer={customer}
          regions={regions}
          countryCode={countryCode}
        />
      </section>
      {features.approvals && (
        <div className="mb-8 flex flex-col gap-y-4">
          <Heading level="h2" className="text-lg text-ink">
            Approval settings
          </Heading>
          <ApprovalSettingsCard company={company} customer={customer} />
        </div>
      )}
      {features.employeeInvites && (
        <div className="mb-8 flex flex-col gap-y-4">
          <Heading level="h2" className="text-lg text-ink">
            Employees
          </Heading>
          <EmployeesCard company={company} />
        </div>
      )}
      {features.employeeInvites && (
        <div className="mb-8 flex flex-col gap-y-4">
          <Heading level="h2" className="text-lg text-ink">
            Invite employees
          </Heading>
          <InviteEmployeeCard company={company} />
        </div>
      )}
    </div>
  )
}
