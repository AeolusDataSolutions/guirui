import { Trash } from "@medusajs/icons"
import { Button, Prompt } from "@medusajs/ui"

interface DeletePromptProps {
  handleDelete: () => Promise<void>
  loading: boolean
  open: boolean
  setOpen: (open: boolean) => void
}

export const DeletePrompt = ({
  handleDelete,
  loading,
  open,
  setOpen,
}: DeletePromptProps) => {
  return (
    <Prompt
      open={open}
      onOpenChange={(nextOpen) => !loading && setOpen(nextOpen)}
    >
      <Prompt.Content>
        <Prompt.Header>
          <Prompt.Title>Delete company?</Prompt.Title>
          <Prompt.Description>This action cannot be undone.</Prompt.Description>
        </Prompt.Header>
        <Prompt.Footer>
          <Button variant="danger" onClick={handleDelete} isLoading={loading}>
            <Trash />
            Delete
          </Button>
          <Prompt.Cancel disabled={loading}>Cancel</Prompt.Cancel>
        </Prompt.Footer>
      </Prompt.Content>
    </Prompt>
  )
}
