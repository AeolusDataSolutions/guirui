const Radio = ({
  checked,
  "data-testid": dataTestId,
  disabled,
}: {
  checked: boolean
  "data-testid"?: string
  disabled?: boolean
}) => {
  return (
    <>
      <button
        type="button"
        role="radio"
        aria-checked="true"
        data-state={checked ? "checked" : "unchecked"}
        className="group relative flex h-5 w-5 items-center justify-center outline-none"
        data-testid={dataTestId || "radio-button"}
        disabled={disabled}
      >
        <div className="flex h-[14px] w-[14px] items-center justify-center rounded-full border border-ink-muted bg-paper group-hover:border-ink group-data-[state=checked]:border-ink group-disabled:opacity-50 motion-safe:transition-colors">
          {checked && (
            <span
              data-state={checked ? "checked" : "unchecked"}
              className="group flex items-center justify-center"
            >
              <div className="h-1.5 w-1.5 rounded-full bg-ink"></div>
            </span>
          )}
        </div>
      </button>
    </>
  )
}

export default Radio
