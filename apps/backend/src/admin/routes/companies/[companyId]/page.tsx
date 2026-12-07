import { Avatar, Badge, Container, Heading, Table, Text } from "@medusajs/ui"
import { Link, useParams } from "react-router-dom"
import { useCompany } from "../../../hooks/api/companies"
import { statusBadgeColor } from "../../../lib/company-status"
import { formatInquiryTypes } from "../../../../utils/wholesale"
import { CompanyActionsMenu, CompanyReviewActions } from "../components"

const CompanyDetails = () => {
  const { companyId } = useParams()
  const { data, isPending, error } = useCompany(companyId!)

  if (isPending) {
    return <Text role="status">Loading company…</Text>
  }

  if (error) {
    return <Text role="alert">{error.message}</Text>
  }

  const company = data.company
  const details = [
    ["Email", company.email],
    ["Phone", company.phone],
    ["Address", company.address],
    ["City", company.city],
    ["State or province", company.state],
    ["ZIP or postal code", company.zip],
    ["Country", company.country?.toUpperCase()],
    ["Currency", company.currency_code?.toUpperCase()],
    ["Business type", company.business_type],
    ["Interested in", formatInquiryTypes(company.inquiry_types)],
    ["Website or social", company.website_or_social],
    ["Expected monthly volume", company.expected_monthly_volume],
    ["US EIN", company.us_ein],
    ["CA GST/HST number", company.ca_gst_hst_number],
    ["Tax exempt", company.tax_exempt ? "Yes" : "No"],
    [
      "Approved at",
      company.approved_at && new Date(company.approved_at).toLocaleString(),
    ],
    ["Approved by", company.approved_by],
    ["Internal notes", company.notes],
  ]

  return (
    <div className="flex flex-col gap-4">
      <Container className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-4">
          <div className="flex items-center gap-2">
            <Avatar
              src={company.logo_url || undefined}
              fallback={company.name.charAt(0)}
            />
            <Heading>{company.name}</Heading>
            <Badge
              size="small"
              color={statusBadgeColor(company.status)}
              className="capitalize"
            >
              {company.status}
            </Badge>
          </div>
          <CompanyActionsMenu company={company} />
        </div>
        <div className="border-b px-6 py-4">
          <CompanyReviewActions company={company} />
        </div>
        <Table>
          <Table.Body>
            {details.map(([label, value]) => (
              <Table.Row key={label}>
                <Table.Cell className="w-52 font-medium">{label}</Table.Cell>
                <Table.Cell className="whitespace-pre-wrap break-words">
                  {value || "—"}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Container>
      <Container className="overflow-hidden p-0">
        <div className="border-b px-6 py-4">
          <Heading level="h2">Employees</Heading>
        </div>
        {company.employees?.length ? (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Name</Table.HeaderCell>
                <Table.HeaderCell>Email</Table.HeaderCell>
                <Table.HeaderCell>Role</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {company.employees.map((employee) => {
                const customer = employee.customer
                const name = [customer?.first_name, customer?.last_name]
                  .filter(Boolean)
                  .join(" ")
                return (
                  <Table.Row key={employee.id}>
                    <Table.Cell>
                      {customer?.id ? (
                        <Link
                          to={`/customers/${customer.id}`}
                          className="hover:underline"
                        >
                          {name || customer.email}
                        </Link>
                      ) : (
                        name || "—"
                      )}
                    </Table.Cell>
                    <Table.Cell>{customer?.email || "—"}</Table.Cell>
                    <Table.Cell>
                      {employee.is_admin ? "Admin" : "Employee"}
                    </Table.Cell>
                  </Table.Row>
                )
              })}
            </Table.Body>
          </Table>
        ) : (
          <Text className="px-6 py-4 text-ui-fg-subtle">No employees.</Text>
        )}
      </Container>
    </div>
  )
}

export default CompanyDetails
