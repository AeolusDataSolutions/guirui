import {
  Button,
  FocusModal,
  Heading,
  Input,
  Label,
  RadioGroup,
  Select,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
import {
  PACKAGE_TYPES,
  buyLabel,
  chitChatsQueryKey,
  clampQuantity,
  defaultQuantities,
  errorText,
  findRate,
  formatCad,
  hasErrors,
  requestQuote,
  selectedItems,
  toParcel,
  totalWeightGrams,
  validateQuoteForm,
  type ChitChatsItem,
  type ChitChatsMode,
  type PackageType,
  type ParcelForm,
  type Quote,
} from "../../lib/chit-chats"

type Props = {
  orderId: string
  items: ChitChatsItem[]
  mode: ChitChatsMode
  onClose: () => void
}

const DIMENSIONS = [
  { key: "length_cm", label: "Length (cm)" },
  { key: "width_cm", label: "Width (cm)" },
  { key: "height_cm", label: "Height (cm)" },
] as const

/** Mounted only while open, so every visit starts from a clean form. */
export const CreateLabelModal = ({ orderId, items, mode, onClose }: Props) => {
  const queryClient = useQueryClient()
  const [quantities, setQuantities] = useState(() => defaultQuantities(items))
  const [parcel, setParcel] = useState<ParcelForm>(() => ({
    package_type: "parcel",
    weight_g: String(totalWeightGrams(items, defaultQuantities(items)) || ""),
    length_cm: "",
    width_cm: "",
    height_cm: "",
  }))
  const [weightEdited, setWeightEdited] = useState(false)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [lastShipmentId, setLastShipmentId] = useState<string | null>(null)
  const [postageType, setPostageType] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  // Bumped on every input change so a slow quote cannot land on changed details.
  const inputVersion = useRef(0)

  const selected = selectedItems(items, quantities)
  const errors = validateQuoteForm(selected, parcel)
  const rate = quote ? findRate(quote.rates, postageType) : undefined

  const resetQuote = () => {
    inputVersion.current += 1
    setQuote(null)
    setPostageType("")
    setError(null)
  }

  const onQuantity = (id: string, max: number, value: string) => {
    const next = { ...quantities, [id]: clampQuantity(value, max) }
    setQuantities(next)
    if (!weightEdited) {
      const weight = totalWeightGrams(items, next)
      setParcel((current) => ({ ...current, weight_g: weight ? String(weight) : "" }))
    }
    resetQuote()
  }

  const onParcel = (field: keyof ParcelForm, value: string) => {
    if (field === "weight_g") {
      setWeightEdited(true)
    }
    setParcel((current) => ({ ...current, [field]: value }))
    resetQuote()
  }

  const quoteMutation = useMutation({
    mutationFn: (version: number) =>
      requestQuote(orderId, {
        items: selected,
        parcel: toParcel(parcel),
        ...(lastShipmentId ? { replace_shipment_id: lastShipmentId } : {}),
      }).then((response) => ({ response, version })),
    onSuccess: ({ response, version }) => {
      if (version !== inputVersion.current) {
        // Details changed while waiting. Keep the id so the next quote replaces it.
        setLastShipmentId(response.quote.shipment_id)
        return
      }
      setQuote(response.quote)
      setLastShipmentId(response.quote.shipment_id)
    },
    onError: (err) => setError(errorText(err)),
  })

  const buyMutation = useMutation({
    mutationFn: () => {
      if (!quote || !rate) {
        throw new Error("Choose a shipping rate first.")
      }
      return buyLabel(orderId, {
        shipment_id: quote.shipment_id,
        postage_type: rate.postage_type,
        expected_amount: rate.amount_cad,
        items: selected,
      })
    },
    onSuccess: async () => {
      toast.success("Label purchased")
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: chitChatsQueryKey(orderId) }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["order"] }),
      ])
      onClose()
    },
    onError: (err) => setError(errorText(err)),
  })

  const busy = quoteMutation.isPending || buyMutation.isPending

  const getRates = () => {
    setShowErrors(true)
    setError(null)
    if (hasErrors(errors)) {
      return
    }
    quoteMutation.mutate(inputVersion.current)
  }

  const buy = () => {
    if (!rate || buyMutation.isPending) {
      return
    }
    setError(null)
    buyMutation.mutate()
  }

  const fieldError = (key: keyof typeof errors) =>
    showErrors && errors[key] ? (
      <Text size="small" leading="compact" className="text-ui-fg-error">
        {errors[key]}
      </Text>
    ) : null

  return (
    <FocusModal
      open
      onOpenChange={(open) => {
        if (!open && !busy) {
          onClose()
        }
      }}
    >
      <FocusModal.Content>
        <FocusModal.Header>
          <FocusModal.Title asChild>
            <Heading level="h2">Create Chit Chats label</Heading>
          </FocusModal.Title>
        </FocusModal.Header>
        <FocusModal.Body className="flex flex-col items-center overflow-y-auto py-8">
          <div className="flex w-full max-w-[560px] flex-col gap-y-6">
            <section className="flex flex-col gap-y-3" aria-label="Items to ship">
              <Text size="small" leading="compact" weight="plus">
                Items to ship
              </Text>
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-x-4">
                  <Label htmlFor={`chit-chats-qty-${item.id}`} size="small">
                    {item.title}
                    {item.sku ? `, ${item.sku}` : ""} (up to {item.quantity})
                  </Label>
                  <Input
                    id={`chit-chats-qty-${item.id}`}
                    type="number"
                    min={0}
                    max={item.quantity}
                    step={1}
                    size="small"
                    className="w-20"
                    value={String(quantities[item.id] ?? 0)}
                    onChange={(event) => onQuantity(item.id, item.quantity, event.target.value)}
                    disabled={busy}
                  />
                </div>
              ))}
              {fieldError("items")}
            </section>

            <section className="flex flex-col gap-y-3" aria-label="Package">
              <Text size="small" leading="compact" weight="plus">
                Package
              </Text>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="chit-chats-package-type" size="small">
                  Package type
                </Label>
                <Select
                  value={parcel.package_type}
                  onValueChange={(value) => onParcel("package_type", value as PackageType)}
                  disabled={busy}
                >
                  <Select.Trigger id="chit-chats-package-type" aria-label="Package type">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    {PACKAGE_TYPES.map((type) => (
                      <Select.Item key={type.value} value={type.value}>
                        {type.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="chit-chats-weight" size="small">
                  Weight (g)
                </Label>
                <Input
                  id="chit-chats-weight"
                  type="number"
                  min={0}
                  inputMode="decimal"
                  value={parcel.weight_g}
                  onChange={(event) => onParcel("weight_g", event.target.value)}
                  disabled={busy}
                />
                {fieldError("weight_g")}
              </div>
              <div className="grid grid-cols-3 gap-x-3">
                {DIMENSIONS.map(({ key, label }) => (
                  <div key={key} className="flex flex-col gap-y-1">
                    <Label htmlFor={`chit-chats-${key}`} size="small">
                      {label}
                    </Label>
                    <Input
                      id={`chit-chats-${key}`}
                      type="number"
                      min={0}
                      inputMode="decimal"
                      value={parcel[key]}
                      onChange={(event) => onParcel(key, event.target.value)}
                      disabled={busy}
                    />
                    {fieldError(key)}
                  </div>
                ))}
              </div>
              <div>
                <Button
                  size="small"
                  variant="secondary"
                  onClick={getRates}
                  isLoading={quoteMutation.isPending}
                  disabled={busy}
                >
                  Get rates
                </Button>
              </div>
            </section>

            {quote ? (
              <section className="flex flex-col gap-y-3" aria-label="Shipping rates">
                <Text size="small" leading="compact" weight="plus">
                  Shipping rates
                </Text>
                {quote.rates.length === 0 ? (
                  <Text size="small" leading="compact" className="text-ui-fg-subtle">
                    Chit Chats returned no rates for this parcel and address.
                  </Text>
                ) : (
                  <RadioGroup
                    value={postageType}
                    onValueChange={setPostageType}
                    aria-label="Shipping rate"
                    disabled={busy}
                  >
                    {quote.rates.map((option) => (
                      <div key={option.postage_type} className="flex items-start gap-x-3">
                        <RadioGroup.Item
                          value={option.postage_type}
                          id={`chit-chats-rate-${option.postage_type}`}
                        />
                        <Label
                          htmlFor={`chit-chats-rate-${option.postage_type}`}
                          className="flex flex-col"
                        >
                          <span>
                            {option.description}, {formatCad(option.amount_cad)}
                          </span>
                          <span className="text-ui-fg-subtle">
                            {option.delivery_time}
                            {option.tariff_cad
                              ? `, includes ${formatCad(option.tariff_cad)} in duties and taxes`
                              : ""}
                          </span>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                )}
              </section>
            ) : null}

            {mode === "live" ? (
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                This is the live account. Buying a label charges the Chit Chats account.
              </Text>
            ) : null}
            {buyMutation.isPending ? (
              <Text size="small" leading="compact" role="status" className="text-ui-fg-subtle">
                Buying the label. This can take up to 30 seconds, please keep this open.
              </Text>
            ) : null}
            {error ? (
              <Text size="small" leading="compact" role="alert" className="text-ui-fg-error">
                {error}
              </Text>
            ) : null}
          </div>
        </FocusModal.Body>
        <FocusModal.Footer>
          <Button size="small" variant="secondary" onClick={onClose} disabled={busy}>
            Close
          </Button>
          <Button
            size="small"
            onClick={buy}
            isLoading={buyMutation.isPending}
            disabled={!rate || busy}
          >
            {rate ? `Buy label for ${formatCad(rate.amount_cad)}` : "Buy label"}
          </Button>
        </FocusModal.Footer>
      </FocusModal.Content>
    </FocusModal>
  )
}
