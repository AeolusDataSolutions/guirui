import { updateLineItem } from "@/lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import { useState, useRef, useEffect } from "react"

const AddNoteButton = ({
  item,
  disabled,
}: {
  item: HttpTypes.StoreCartLineItem
  disabled?: boolean
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [note, setNote] = useState((item.metadata?.note as string) || "")
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isOpen])

  const setNoteMetadata = async (newNote: string) => {
    setIsOpen(false)
    await updateLineItem({
      lineId: item.id,
      data: { quantity: item.quantity, metadata: { note: newNote?.trim() } },
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      setNoteMetadata(note)
    }
  }

  const handleBlur = () => {
    setNoteMetadata(note)
    setIsOpen(false)
  }

  const deleteNote = () => {
    setNote("")
    setNoteMetadata("")
    setIsOpen(false)
  }

  return (
    <div className="relative w-fit flex items-center justify-center">
      {!note && !isOpen && (
        <button
          className={clx(
            "flex min-h-11 w-fit items-center whitespace-nowrap px-1 text-storefront-small text-ink-muted underline underline-offset-4 hover:text-ink",
            isOpen ? "opacity-0 pointer-events-none" : "opacity-100",
            disabled ? "opacity-50 pointer-events-none" : "opacity-100"
          )}
          onClick={() => setIsOpen(true)}
          disabled={disabled}
        >
          Add note
        </button>
      )}
      {note?.length > 0 && (
        <span
          className={clx(
            "flex transition-opacity duration-150 items-center justify-center gap-x-1 text-ink-muted text-storefront-small line-clamp-none",
            isOpen ? "opacity-0 pointer-events-none" : "opacity-100"
          )}
        >
          <span className="text-ink">Note:&nbsp;</span>
          <span
            className="text-ink-muted italic cursor-pointer hover:text-ink hover:underline"
            onClick={() => setIsOpen(true)}
          >
            {note}
          </span>
          <button
            className="ml-2 inline-flex min-h-11 min-w-11 items-center justify-center text-storefront-small text-ink-muted hover:text-ink"
            aria-label="Remove note"
            onClick={deleteNote}
          >
            x
          </button>
        </span>
      )}
      <div
        className={`absolute left-0 flex text-ink-muted text-xs transition-all duration-150 items-center justify-center self-center ${
          isOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <span className="text-ink">Note:&nbsp;</span>

        <input
          ref={inputRef}
          className="storefront-field max-w-32 px-2 text-sm small:max-w-40"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => handleKeyDown(e)}
          onBlur={() => handleBlur()}
        />
      </div>
    </div>
  )
}

export default AddNoteButton
