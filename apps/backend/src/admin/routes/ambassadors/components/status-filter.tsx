import { Select } from "@medusajs/ui"

export const StatusFilter = <T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T | "all"
  options: readonly T[]
  onChange: (value: T | "all") => void
  label: string
}) => (
  <Select value={value} onValueChange={(next) => onChange(next as T | "all")}>
    <Select.Trigger aria-label={label} className="w-40">
      <Select.Value />
    </Select.Trigger>
    <Select.Content>
      <Select.Item value="all">All</Select.Item>
      {options.map((option) => (
        <Select.Item key={option} value={option}>
          {option.charAt(0).toUpperCase() + option.slice(1)}
        </Select.Item>
      ))}
    </Select.Content>
  </Select>
)
