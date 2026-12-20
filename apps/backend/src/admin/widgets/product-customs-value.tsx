import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/client"
import { errorText } from "../lib/chit-chats"
import {
  formatCustomsValue,
  nextMetadata,
  readCustomsValue,
  toCustomsForm,
  toCustomsValue,
  validateCustomsForm,
  type CustomsErrors,
  type CustomsForm,
} from "../lib/customs-value"

const FIELDS = [
  { key: "usd", label: "US$ (US shipments)" },
  { key: "cad", label: "CA$ (Canadian shipments)" },
] as const

const ProductCustomsValueWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()
  const current = readCustomsValue(product.metadata)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<CustomsForm>(toCustomsForm(current))
  const [errors, setErrors] = useState<CustomsErrors>({})

  const save = useMutation({
    mutationFn: () =>
      sdk.admin.product.update(product.id, {
        metadata: nextMetadata(product.metadata, toCustomsValue(form)),
      }),
    onSuccess: async () => {
      toast.success("Customs value saved")
      setEditing(false)
      await queryClient.invalidateQueries({
        predicate: (query) => String(query.queryKey[0]).startsWith("product"),
      })
    },
    onError: (error) => toast.error(errorText(error)),
  })

  const onSave = () => {
    const found = validateCustomsForm(form)
    setErrors(found)
    if (Object.keys(found).length === 0) {
      save.mutate()
    }
  }

  const onEdit = () => {
    setForm(toCustomsForm(current))
    setErrors({})
    setEditing(true)
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Customs value</Heading>
        {editing ? null : (
          <Button size="small" variant="secondary" onClick={onEdit}>
            Edit
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-y-3 px-6 py-4">
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Declared on Chit Chats labels for items sold at no price, like a free sample.
          Items with a price declare what the customer paid.
        </Text>
        {editing ? (
          <>
            {FIELDS.map(({ key, label }) => (
              <div key={key} className="flex flex-col gap-y-1">
                <Label size="small" htmlFor={`customs-${key}`}>
                  {label}
                </Label>
                <Input
                  id={`customs-${key}`}
                  size="small"
                  inputMode="decimal"
                  placeholder="Not set"
                  value={form[key]}
                  onChange={(event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))}
                  aria-invalid={Boolean(errors[key])}
                />
                {errors[key] ? (
                  <Text size="small" leading="compact" className="text-ui-fg-error">
                    {errors[key]}
                  </Text>
                ) : null}
              </div>
            ))}
            <div className="flex items-center justify-end gap-x-2">
              <Button
                size="small"
                variant="secondary"
                onClick={() => setEditing(false)}
                disabled={save.isPending}
              >
                Cancel
              </Button>
              <Button size="small" onClick={onSave} isLoading={save.isPending} disabled={save.isPending}>
                Save
              </Button>
            </div>
          </>
        ) : (
          <Text size="small" leading="compact" weight="plus">
            {formatCustomsValue(current)}
          </Text>
        )}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.side",
})

export default ProductCustomsValueWidget
