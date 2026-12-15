"use client"

import { saveStandingOrderAddress } from "@/lib/data/standing-orders"
import { toAddressInput, type EditTarget } from "@/lib/util/standing-order"
import type { MedusaAddressFields } from "@/lib/util/stripe-address"
import StripeAddressField from "@/modules/checkout/components/stripe-address-field"
import Button from "@/modules/common/components/button"
import Input from "@/modules/common/components/input"
import type { StandingOrder } from "@/types/standing-order"
import { useTranslations } from "next-intl"
import { useRef, useState } from "react"
import type { Controls } from "../shared/controls"
import EditNote from "../shared/edit-note"
import Section from "../shared/section"
import StatusMessage from "../shared/status-message"

const FIELDS = [
  { name: "first_name", label: "firstName", required: true, autoComplete: "given-name" },
  { name: "last_name", label: "lastName", required: true, autoComplete: "family-name" },
  { name: "company", label: "company", required: false, autoComplete: "organization" },
  { name: "address_1", label: "address1", required: true, autoComplete: "address-line1" },
  { name: "address_2", label: "address2", required: false, autoComplete: "address-line2" },
  { name: "city", label: "city", required: true, autoComplete: "address-level2" },
  { name: "province", label: "province", required: false, autoComplete: "address-level1" },
  { name: "postal_code", label: "postalCode", required: true, autoComplete: "postal-code" },
  { name: "phone", label: "phone", required: false, autoComplete: "tel" },
] as const

const FALLBACK_STRIPE_FIELDS = FIELDS.filter(
  (f) => f.name !== "company" && f.name !== "phone"
)

const text = (value: unknown): string => (typeof value === "string" ? value : "")

const toMedusaFields = (
  address: StandingOrder["shipping_address"]
): MedusaAddressFields => ({
  first_name: text(address.first_name),
  last_name: text(address.last_name),
  address_1: text(address.address_1),
  address_2: text(address.address_2),
  city: text(address.city),
  province: text(address.province),
  postal_code: text(address.postal_code),
  country_code: text(address.country_code).toLowerCase() || "us",
})

/** The shipping address of the standing order, shown and edited. */
export default function AddressForm({
  order,
  target,
  editable,
  controls,
}: {
  order: StandingOrder
  target: EditTarget | null
  editable: boolean
  controls: Controls
}) {
  const t = useTranslations("StandingOrder.account.address")
  const done = useTranslations("StandingOrder.account.done")
  const [editing, setEditing] = useState(false)
  const [missing, setMissing] = useState(false)
  const [stripeFields, setStripeFields] = useState<MedusaAddressFields>(() =>
    toMedusaFields(order.shipping_address)
  )
  const [resetKey, setResetKey] = useState(0)
  const editButton = useRef<HTMLButtonElement>(null)
  const address = order.shipping_address
  const country = text(address.country_code).toUpperCase()

  const startEditing = () => {
    setStripeFields(toMedusaFields(address))
    setResetKey((k) => k + 1)
    setEditing(true)
  }

  const close = () => {
    setEditing(false)
    setMissing(false)
    // The edit button is back after this render; hand focus to it.
    requestAnimationFrame(() => editButton.current?.focus())
  }

  return (
    <Section title={t("heading")} testId="standing-order-address">
      {editing ? (
        <form
          className="flex flex-col gap-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const input = toAddressInput({
              ...Object.fromEntries(FIELDS.map(({ name }) => [name, form.get(name)])),
              country_code: address.country_code,
            })
            if (!input) {
              setMissing(true)
              return
            }
            setMissing(false)
            void controls
              .act("address", () => saveStandingOrderAddress(order.id, input), done("saved"))
              .then((ok) => {
                if (ok) close()
              })
          }}
        >
          <StripeAddressField
            mode="shipping"
            currencyCode={order.currency_code}
            allowedCountries={country ? [country] : ["US", "CA"]}
            fields={stripeFields}
            resetKey={resetKey}
            onChange={setStripeFields}
            fallback={
              <>
                {FALLBACK_STRIPE_FIELDS.map((field) => (
                  <Input
                    key={field.name}
                    name={field.name}
                    label={t(field.label)}
                    defaultValue={text(address[field.name])}
                    required={field.required}
                    autoComplete={field.autoComplete}
                    maxLength={200}
                  />
                ))}
              </>
            }
          />
          <Input
            name="company"
            label={t("company")}
            defaultValue={text(address.company)}
            autoComplete="organization"
            maxLength={200}
          />
          <Input
            name="phone"
            label={t("phone")}
            defaultValue={text(address.phone)}
            autoComplete="tel"
            maxLength={200}
          />
          <p className="text-storefront-small text-ink-muted">
            {t("country")}: {country}
          </p>
          {missing && (
            <p role="alert" className="break-words text-storefront-small text-ember">
              {t("missing")}
            </p>
          )}
          <EditNote target={target} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" isLoading={controls.busy === "address"} disabled={controls.busy !== null} data-testid="standing-order-address-save">
              {t("save")}
            </Button>
            <Button type="button" variant="secondary" disabled={controls.busy !== null} onClick={close}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <address className="break-words not-italic text-ink" data-testid="standing-order-address-text">
            {[
              [text(address.first_name), text(address.last_name)].filter(Boolean).join(" "),
              text(address.company),
              text(address.address_1),
              text(address.address_2),
              [text(address.city), text(address.province), text(address.postal_code)]
                .filter(Boolean)
                .join(" "),
              country,
            ]
              .filter(Boolean)
              .map((line, index) => (
                <span key={index} className="block">
                  {line}
                </span>
              ))}
          </address>
          {editable && (
            <div>
              <button
                ref={editButton}
                type="button"
                className="btn-secondary"
                onClick={startEditing}
                data-testid="standing-order-address-edit"
              >
                {t("edit")}
              </button>
            </div>
          )}
        </>
      )}
      <StatusMessage scope="address" status={controls.status} />
    </Section>
  )
}
