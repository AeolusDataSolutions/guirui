import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BuildingStorefront } from "@medusajs/icons"
import {
  Avatar,
  Badge,
  Button,
  Container,
  Heading,
  Select,
  Table,
  Text,
} from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"
import type { CompanyStatus } from "../../../utils/wholesale"
import { useCompanies } from "../../hooks/api/companies"
import {
  formatInquiryTypes,
  statusBadgeColor,
} from "../../lib/company-status"
import { CompanyActionsMenu } from "./components/company-actions-menu"

const pageSize = 50
const statusLabels = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
  all: "All statuses",
} as const satisfies Record<CompanyStatus | "all", string>

const Companies = () => {
  const [status, setStatus] = useState<CompanyStatus | "all">("pending")
  const [page, setPage] = useState(0)
  const { data, isPending, error } = useCompanies({
    status: status === "all" ? undefined : status,
    limit: pageSize,
    offset: page * pageSize,
  })

  const hasNextPage = Boolean(data && (page + 1) * pageSize < data.count)

  return (
    <Container className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <Heading>Companies</Heading>
        <Select
          value={status}
          onValueChange={(value: CompanyStatus | "all") => {
            setStatus(value)
            setPage(0)
          }}
        >
          <Select.Trigger aria-label="Filter by status" className="w-40">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            {Object.entries(statusLabels).map(([value, label]) => (
              <Select.Item key={value} value={value}>
                {label}
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
      </div>
      {isPending && (
        <Text className="px-6 py-4" role="status">
          Loading companies…
        </Text>
      )}
      {error && (
        <Text className="px-6 py-4 text-ui-fg-error" role="alert">
          {error.message}
        </Text>
      )}
      {data && (
        <>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Company</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Interest</Table.HeaderCell>
                <Table.HeaderCell>Phone</Table.HeaderCell>
                <Table.HeaderCell>Email</Table.HeaderCell>
                <Table.HeaderCell>Address</Table.HeaderCell>
                <Table.HeaderCell>Employees</Table.HeaderCell>
                <Table.HeaderCell>Actions</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.companies.map((company) => (
                <Table.Row key={company.id}>
                  <Table.Cell>
                    <Link
                      to={`/companies/${company.id}`}
                      className="flex items-center gap-2 hover:underline"
                    >
                      <Avatar
                        src={company.logo_url || undefined}
                        fallback={company.name.charAt(0)}
                      />
                      {company.name}
                    </Link>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge
                      size="small"
                      color={statusBadgeColor(company.status)}
                      className="capitalize"
                    >
                      {company.status}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    {formatInquiryTypes(company.inquiry_types) || "—"}
                  </Table.Cell>
                  <Table.Cell>{company.phone || "—"}</Table.Cell>
                  <Table.Cell>{company.email}</Table.Cell>
                  <Table.Cell>
                    {[
                      company.address,
                      company.city,
                      [company.state, company.zip].filter(Boolean).join(" "),
                    ]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </Table.Cell>
                  <Table.Cell>{company.employees?.length ?? 0}</Table.Cell>
                  <Table.Cell>
                    <CompanyActionsMenu company={company} />
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          {data.companies.length === 0 && (
            <Text className="px-6 py-4 text-ui-fg-subtle">
              {page > 0
                ? "No companies on this page."
                : status === "all"
                  ? "No companies found."
                  : `No ${status} companies.`}
            </Text>
          )}
          {(page > 0 || hasNextPage) && (
            <div className="flex items-center justify-end gap-2 border-t px-6 py-3">
              <Button
                size="small"
                variant="secondary"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <Text size="small">Page {page + 1}</Text>
              <Button
                size="small"
                variant="secondary"
                disabled={!hasNextPage}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Companies",
  icon: BuildingStorefront,
})

export default Companies
