import { Envelope, Plus, XCircle } from "@medusajs/icons"
import { Badge, Heading, Table, Text, toast } from "@medusajs/ui"
import { ActionMenu } from "../../../components/common/action-menu"
import { useState } from "react"
import {
  useApplications,
  useUpdateApplication,
  type AmbassadorApplication,
  type ApplicationStatus,
} from "../../../hooks/api/ambassadors"
import { formatDate } from "../../../lib/ambassador-format"
import { AmbassadorFormModalHost } from "./ambassador-form-modal"
import { SafeText } from "../../../components/common/safe-text"
import { StatusFilter } from "../../../components/common/status-filter"

const STATUSES = ["new", "invited", "declined"] as const satisfies readonly ApplicationStatus[]
const COLORS = { new: "orange", invited: "green", declined: "grey" } as const

export const ApplicationsTab = () => {
  const [status, setStatus] = useState<ApplicationStatus | "all">("new")
  const [creating, setCreating] = useState<AmbassadorApplication | null>(null)
  const { data, isPending, error } = useApplications(status === "all" ? undefined : status)
  const update = useUpdateApplication()

  const mark = (id: string, next: ApplicationStatus) =>
    update.mutate(
      { id, status: next },
      {
        onSuccess: () => toast.success(`Marked ${next}`),
        onError: (e) => toast.error(e.message),
      }
    )

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h2">Applications</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Marking an application invited or declined emails the applicant automatically. Creating an ambassador sends their welcome email with code and link.
          </Text>
        </div>
        <StatusFilter<ApplicationStatus> value={status} options={STATUSES} onChange={setStatus} label="Filter by status" />
      </div>
      {isPending ? <Text className="px-6 py-4" role="status">Loading applications...</Text> : null}
      {error ? <Text className="px-6 py-4 text-ui-fg-error" role="alert">{error.message}</Text> : null}
      {data && data.applications.length === 0 ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">No applications here.</Text>
      ) : null}
      {data && data.applications.length > 0 ? (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Name</Table.HeaderCell>
              <Table.HeaderCell>Country</Table.HeaderCell>
              <Table.HeaderCell>Where they share</Table.HeaderCell>
              <Table.HeaderCell>Message</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Date</Table.HeaderCell>
              <Table.HeaderCell>Actions</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.applications.map((application) => (
              <Table.Row key={application.id}>
                <Table.Cell className="whitespace-normal">
                  <div>{application.name}</div>
                  <div className="text-ui-fg-subtle txt-small break-all">{application.email}</div>
                </Table.Cell>
                <Table.Cell>{application.country}</Table.Cell>
                <Table.Cell className="max-w-[220px] whitespace-normal break-words">
                  <SafeText text={application.where_you_share} />
                </Table.Cell>
                <Table.Cell className="min-w-[200px] max-w-[280px] whitespace-normal break-words">
                  <div className="line-clamp-3" title={application.message ?? undefined}>
                    <SafeText text={application.message} />
                  </div>
                </Table.Cell>
                <Table.Cell>
                  <Badge size="2xsmall" color={COLORS[application.status]}>
                    {application.status}
                  </Badge>
                </Table.Cell>
                <Table.Cell>{formatDate(application.created_at)}</Table.Cell>
                <Table.Cell>
                  <ActionMenu
                    groups={[
                      {
                        actions: [
                          {
                            icon: <Plus />,
                            label: "Create ambassador",
                            onClick: () => setCreating(application),
                          },
                        ],
                      },
                      {
                        actions: [
                          ...(application.status !== "invited"
                            ? [{ icon: <Envelope />, label: "Mark invited", disabled: update.isPending, onClick: () => mark(application.id, "invited") }]
                            : []),
                          ...(application.status !== "declined"
                            ? [{ icon: <XCircle />, label: "Mark declined", disabled: update.isPending, onClick: () => mark(application.id, "declined") }]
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
      <AmbassadorFormModalHost
        key={creating?.id ?? "none"}
        open={creating !== null}
        onOpenChange={(open) => !open && setCreating(null)}
        prefill={
          creating
            ? { name: creating.name, email: creating.email, country: creating.country }
            : undefined
        }
        onCreated={() => {
          if (creating) {
            update.mutate({ id: creating.id, status: "invited", notify: false })
          }
        }}
      />
    </>
  )
}
