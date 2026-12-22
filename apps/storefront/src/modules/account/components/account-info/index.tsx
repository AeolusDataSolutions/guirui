import { useEffect, useState } from "react"
import { useFormStatus } from "react-dom"

type AccountInfoProps = {
  label: string
  currentInfo: React.ReactNode
  isSuccess?: boolean
  isError?: boolean
  errorMessage?: string
  clearState: () => void
  children?: React.ReactNode
  "data-testid"?: string
}

const AccountInfo = ({
  label,
  currentInfo,
  isSuccess,
  isError,
  clearState,
  errorMessage = "We couldn’t save your changes. Please try again.",
  children,
  "data-testid": dataTestid,
}: AccountInfoProps) => {
  const [editing, setEditing] = useState(false)
  const { pending } = useFormStatus()

  useEffect(() => {
    if (isSuccess) setEditing(false)
  }, [isSuccess])

  return (
    <div className="text-sm" data-testid={dataTestid}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1 [overflow-wrap:anywhere]">
          <span className="label-eyebrow">{label}</span>
          {typeof currentInfo === "string" ? (
            <span className="font-medium text-ink" data-testid="current-info">
              {currentInfo}
            </span>
          ) : (
            currentInfo
          )}
        </div>
        <button
          className="btn-secondary shrink-0 px-4 py-2 min-w-[92px] text-[11px]"
          onClick={() => {
            clearState()
            setEditing(!editing)
          }}
          type={editing ? "reset" : "button"}
          aria-expanded={editing}
          disabled={pending}
          data-testid="edit-button"
          data-active={editing}
        >
          {editing ? "Cancel" : "Edit"}
        </button>
      </div>

      {isSuccess && (
        <p
          role="status"
          className="bg-paper-deep font-sans text-xs px-3 py-2.5 my-3 text-ink"
          data-testid="success-message"
        >
          {label} updated successfully.
        </p>
      )}

      {editing && (
        <div className="flex flex-col gap-y-3 py-4 mt-2 border-t border-mist">
          {children}
          {isError && (
            <p
              role="alert"
              className="bg-ember/10 border border-ember/30 text-ember font-sans text-xs px-3 py-2.5"
              data-testid="error-message"
            >
              {errorMessage}
            </p>
          )}
          <div className="flex items-center justify-end mt-2">
            <button
              disabled={pending}
              className="btn-ink w-full small:w-auto"
              type="submit"
              data-testid="save-button"
            >
              {pending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default AccountInfo
