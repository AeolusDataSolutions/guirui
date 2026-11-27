import { Drawer, toast } from "@medusajs/ui"
import type { QueryCompany } from "../../../../types"
import { useUpdateCompany } from "../../../hooks/api/companies"
import { CompanyForm } from "./company-form"

export function CompanyUpdateDrawer({
  company,
  open,
  setOpen,
}: {
  company: QueryCompany
  open: boolean
  setOpen: (open: boolean) => void
}) {
  const { mutate, isPending, error } = useUpdateCompany(company.id)

  return (
    <Drawer
      open={open}
      onOpenChange={(nextOpen) => !isPending && setOpen(nextOpen)}
    >
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>Edit company</Drawer.Title>
        </Drawer.Header>
        <CompanyForm
          handleSubmit={(changes) =>
            mutate(changes, {
              onSuccess: () => {
                setOpen(false)
                toast.success("Company updated")
              },
            })
          }
          loading={isPending}
          error={error}
          company={company}
        />
      </Drawer.Content>
    </Drawer>
  )
}
