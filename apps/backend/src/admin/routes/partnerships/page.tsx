import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Buildings, CheckCircle, Envelope, XCircle } from "@medusajs/icons"
import { Badge, Container, Heading, Table, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import { ActionMenu } from "../../components/common/action-menu"
import { SafeText } from "../../components/common/safe-text"
import { StatusFilter } from "../../components/common/status-filter"
import {
  usePartnershipInquiries,
  useUpdatePartnershipInquiry,
  type PartnershipInquiry,
  type PartnershipInquiryStatus,
} from "../../hooks/api/partnerships"
import { formatDate } from "../../lib/ambassador-format"

const STATUSES = ["new", "contacted", "declined"] as const satisfies readonly PartnershipInquiryStatus[]
const COLORS = { new: "orange", contacted: "green", declined: "grey" } as const

const TYPE_LABELS: Record<string, string> = {
  "cafe-feature": "Cafe feature",
  "tasting-popup": "Tasting pop-up",
  sampling: "Sampling",
  collaboration: "Collaboration",
  "corporate-gifting": "Corporate gifting",
  creator: "Creator",
  other: "Other",
}

const REACH_LABELS: Record<string, string> = {
  "under-1k": "Under 1k",
  "1k-10k": "1k-10k",
  "10k-50k": "10k-50k",
  "over-50k": "Over 50k",
  "not-sure": "Not sure",
}

const location = (inquiry: PartnershipInquiry) =>
  [inquiry.city, inquiry.country].filter(Boolean).join(", ")

const PartnershipsPage = () => {
  const [status, setStatus] = useState<PartnershipInquiryStatus | "all">("new")
  const { data, isPending, error } = usePartnershipInquiries(status === "all" ? undefined : status)
  const update = useUpdatePartnershipInquiry()

  const mark = (id: string, next: PartnershipInquiryStatus) =>
    update.mutate(
      { id, status: next },
      {
        onSuccess: () => toast.success(`Marked ${next}`),
        onError: (e) => toast.error(e.message),
      }
    )

  return (
    <Container className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h1">Partnerships</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Inquiries from the /partners page. Reply by email from your own mailbox.
          </Text>
        </div>
        <StatusFilter<PartnershipInquiryStatus>
          value={status}
          options={STATUSES}
          onChange={setStatus}
          label="Filter by status"
        />
      </div>
      {isPending ? <Text className="px-6 py-4" role="status">Loading inquiries...</Text> : null}
      {error ? <Text className="px-6 py-4 text-ui-fg-error" role="alert">{error.message}</Text> : null}
      {data && data.inquiries.length === 0 ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">No inquiries here.</Text>
      ) : null}
      {data && data.inquiries.length > 0 ? (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Organization</Table.HeaderCell>
              <Table.HeaderCell>Contact</Table.HeaderCell>
              <Table.HeaderCell>Interested in</Table.HeaderCell>
              <Table.HeaderCell>Location</Table.HeaderCell>
              <Table.HeaderCell>Reach</Table.HeaderCell>
              <Table.HeaderCell>Timeline</Table.HeaderCell>
              <Table.HeaderCell>Website / social</Table.HeaderCell>
              <Table.HeaderCell>Message</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Date</Table.HeaderCell>
              <Table.HeaderCell>Actions</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.inquiries.map((inquiry) => (
              <Table.Row key={inquiry.id}>
                <Table.Cell className="max-w-[200px] whitespace-normal break-words">
                  {inquiry.organization}
                </Table.Cell>
                <Table.Cell className="whitespace-normal">
                  <div>{inquiry.name}</div>
                  <a
                    href={`mailto:${encodeURIComponent(inquiry.email).replace(/%40/g, "@")}`}
                    className="text-ui-fg-interactive txt-small break-all hover:underline"
                  >
                    {inquiry.email}
                  </a>
                </Table.Cell>
                <Table.Cell className="max-w-[200px] whitespace-normal">
                  <div className="flex flex-wrap gap-1">
                    {inquiry.partnership_types.map((type) => (
                      <Badge key={type} size="2xsmall" color="blue">
                        {TYPE_LABELS[type] ?? type}
                      </Badge>
                    ))}
                  </div>
                </Table.Cell>
                <Table.Cell className="whitespace-normal">{location(inquiry)}</Table.Cell>
                <Table.Cell>{REACH_LABELS[inquiry.audience_reach] ?? inquiry.audience_reach}</Table.Cell>
                <Table.Cell className="max-w-[160px] whitespace-normal break-words">
                  <SafeText text={inquiry.timeline} />
                </Table.Cell>
                <Table.Cell className="max-w-[220px] whitespace-normal break-words">
                  <SafeText text={inquiry.website_or_social} />
                </Table.Cell>
                <Table.Cell className="min-w-[200px] max-w-[280px] whitespace-normal break-words">
                  <div className="line-clamp-3" title={inquiry.message ?? undefined}>
                    <SafeText text={inquiry.message} />
                  </div>
                </Table.Cell>
                <Table.Cell>
                  <Badge size="2xsmall" color={COLORS[inquiry.status]}>
                    {inquiry.status}
                  </Badge>
                </Table.Cell>
                <Table.Cell>{formatDate(inquiry.created_at)}</Table.Cell>
                <Table.Cell>
                  <ActionMenu
                    groups={[
                      {
                        actions: [
                          ...(inquiry.status !== "contacted"
                            ? [{ icon: <Envelope />, label: "Mark contacted", disabled: update.isPending, onClick: () => mark(inquiry.id, "contacted") }]
                            : []),
                          ...(inquiry.status !== "declined"
                            ? [{ icon: <XCircle />, label: "Mark declined", disabled: update.isPending, onClick: () => mark(inquiry.id, "declined") }]
                            : []),
                          ...(inquiry.status !== "new"
                            ? [{ icon: <CheckCircle />, label: "Mark new", disabled: update.isPending, onClick: () => mark(inquiry.id, "new") }]
                            : []),
                        ],
                      },
                    ]}
                  />
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      ) : null}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Partnerships",
  icon: Buildings,
})

export default PartnershipsPage
