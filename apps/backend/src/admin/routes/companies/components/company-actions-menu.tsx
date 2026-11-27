import { PencilSquare, Trash } from "@medusajs/icons"
import { toast } from "@medusajs/ui"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import type { QueryCompany } from "../../../../types"
import { ActionMenu } from "../../../components/common/action-menu"
import { DeletePrompt } from "../../../components/common/delete-prompt"
import { useDeleteCompany } from "../../../hooks/api/companies"
import { CompanyReviewActions } from "./company-review-actions"
import { CompanyUpdateDrawer } from "./company-update-drawer"

export const CompanyActionsMenu = ({ company }: { company: QueryCompany }) => {
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const { mutateAsync: deleteCompany, isPending } = useDeleteCompany(company.id)
  const navigate = useNavigate()

  const handleDelete = async () => {
    try {
      await deleteCompany()
      setDeleteOpen(false)
      toast.success(`Company ${company.name} deleted`)
      navigate("/companies")
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete company",
      )
    }
  }

  return (
    <>
      <CompanyReviewActions
        company={company}
        renderActions={(actions) => (
          <ActionMenu
            groups={[
              {
                actions: [
                  {
                    icon: <PencilSquare />,
                    label: "Edit details",
                    onClick: () => setEditOpen(true),
                  },
                ],
              },
              { actions },
              {
                actions: [
                  {
                    icon: <Trash />,
                    label: "Delete",
                    onClick: () => setDeleteOpen(true),
                  },
                ],
              },
            ]}
          />
        )}
      />
      {editOpen && (
        <CompanyUpdateDrawer
          company={company}
          open={editOpen}
          setOpen={setEditOpen}
        />
      )}
      <DeletePrompt
        handleDelete={handleDelete}
        loading={isPending}
        open={deleteOpen}
        setOpen={setDeleteOpen}
      />
    </>
  )
}
