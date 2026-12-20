"use client"

import { captureEvent } from "@/lib/analytics/posthog"
import { submitApplication, type CafeOfferPrefill } from "@/lib/data/wholesale"
import {
  applicationCountries,
  applicationFieldMaxLengths,
  businessTypes,
  certificateTypes,
  getCertificateError,
  inquiryTypes,
  invitedRequiredFields,
  requiredApplicationFields,
  type InquiryType,
} from "@/lib/util/application-input"
import { type ApplicationAddressFields } from "@/lib/util/application-address"
import ApplicationAddressField from "@/modules/apply/components/application-address-field"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useTranslations } from "next-intl"
import {
  type ComponentProps,
  type ReactNode,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react"

type Contact = Record<"first_name" | "last_name" | "email" | "phone", string>
type FieldName =
  | keyof typeof applicationFieldMaxLengths
  | "password"
  | "country"
  | "business_type"
  | "inquiry_types"
  | "company_phone"
  | "us_ein"
  | "ca_gst_hst_number"
  | "resale_certificate"

type ErrorCode =
  | "required"
  | "tooLong"
  | "email"
  | "country"
  | "businessType"
  | "inquiryTypes"
  | "ein"
  | "gstHst"
  | "fileType"
  | "fileSize"
  | "fileInvalid"
  | "password"

const fieldClass = "storefront-field w-full min-w-0 px-3 py-2"

export default function ApplicationForm({
  countryCode,
  contact,
  invite,
  invitedEmail,
  offer = null,
}: {
  countryCode: string
  contact: Contact | null
  /** The raw token, sent along so the backend can decide at submit time. */
  invite: string | null
  /** Set only when the invitation applies to this visitor. */
  invitedEmail: string | null
  /**
   * A café's own outreach link: its business details, all editable. Email and
   * phone are left for the café to fill in. The backend pre-approves when the
   * email is the one we wrote to, so the same business fields are required.
   */
  offer?: { token: string; prefill: CafeOfferPrefill } | null
}) {
  const invited = invitedEmail !== null
  const requiresBusinessFields = invited || offer !== null
  const prefill = offer?.prefill
  const t = useTranslations("Application")
  const [state, action, pending] = useActionState(
    submitApplication.bind(null, countryCode),
    null
  )
  const initialCountry = prefill?.country ?? (countryCode === "ca" ? "ca" : "us")
  const [address, setAddress] = useState<ApplicationAddressFields>({
    name: prefill?.business_name ?? "",
    address: prefill?.address ?? "",
    city: prefill?.city ?? "",
    state: prefill?.state ?? "",
    zip: prefill?.zip ?? "",
    country: initialCountry,
  })
  const { country } = address
  const [businessType, setBusinessType] = useState("")
  const [selectedInquiryTypes, setSelectedInquiryTypes] = useState<
    InquiryType[]
  >(["wholesale"])
  const toggleInquiryType = (type: InquiryType) => {
    setSelectedInquiryTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    )
  }
  const errors = state && "errors" in state ? state.errors : {}
  const message = state && "message" in state ? state.message : null

  const started = useRef(false)
  const addressReady = useRef(false)
  const received = useRef(false)
  useEffect(() => {
    if (message === "received" && !received.current) {
      received.current = true
      captureEvent("application_received")
    } else if (!addressReady.current) {
      addressReady.current = true
      captureEvent("application_address_ready")
    }
  }, [message])

  if (message === "received") {
    return (
      <div
        role="status"
        className="max-w-prose space-y-4 border border-mist bg-paper-deep p-6 sm:p-10"
      >
        <h2 className="display text-3xl text-ink">{t("receivedTitle")}</h2>
        <p className="text-storefront-body text-ink">{t("reviewTimeline")}</p>
        <LocalizedClientLink
          href="/account"
          className="inline-block text-sm text-ink underline underline-offset-4 hover:text-matcha"
        >
          {t("signIn")}
        </LocalizedClientLink>
      </div>
    )
  }

  const renderField = (
    name: FieldName,
    control: (props: {
      id: string
      name: FieldName
      "aria-invalid": boolean
      "aria-describedby": string | undefined
    }) => ReactNode,
    help?: string,
    label: string = t(`fields.${name}`),
    markRequired = false
  ) => {
    const error = errors[name] as ErrorCode | undefined
    const id = `application-${name}`
    const describedBy = [help && `${id}-help`, error && `${id}-error`]
      .filter(Boolean)
      .join(" ")
    return (
      <div className="min-w-0 space-y-1.5">
        <label htmlFor={id} className="block text-sm font-medium">
          {label}
          {markRequired && (
            <span className="font-normal text-ink-muted">
              {" "}
              {t("requiredMark")}
            </span>
          )}
        </label>
        {control({
          id,
          name,
          "aria-invalid": Boolean(error),
          "aria-describedby": describedBy || undefined,
        })}
        {help && (
          <p id={`${id}-help`} className="text-xs text-ink-muted">
            {help}
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className="text-sm text-ember">
            {t(`errors.${error}`)}
          </p>
        )}
      </div>
    )
  }

  const input = (
    name: FieldName,
    options: ComponentProps<"input"> = {},
    help?: string
  ) => {
    const maxLength =
      applicationFieldMaxLengths[
        name as keyof typeof applicationFieldMaxLengths
      ]
    const invitedRequired =
      requiresBusinessFields &&
      invitedRequiredFields.some((field) => field === name)
    const required = invitedRequired || name in requiredApplicationFields
    return renderField(
      name,
      (props) => (
        <input
          className={fieldClass}
          required={required}
          maxLength={maxLength}
          {...props}
          {...options}
        />
      ),
      help,
      undefined,
      invitedRequired
    )
  }

  return (
    <form
      action={action}
      onChange={() => {
        if (started.current) return
        started.current = true
        captureEvent("application_started")
      }}
      onReset={(event) => event.preventDefault()}
      className="space-y-8"
    >
      {invite && <input type="hidden" name="invite" value={invite} />}
      {offer && <input type="hidden" name="offer" value={offer.token} />}
      <fieldset
        disabled={pending}
        className="min-w-0 border-t border-mist pt-4"
      >
        <legend className="label-eyebrow pr-3">{t("contact")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {input("first_name", {
            autoComplete: "given-name",
            defaultValue: contact?.first_name,
          })}
          {input("last_name", {
            autoComplete: "family-name",
            defaultValue: contact?.last_name,
          })}
          {input("email", {
            type: "email",
            autoComplete: "email",
            defaultValue: contact?.email ?? invitedEmail ?? undefined,
            readOnly: Boolean(contact) || invited,
          })}
          {input("phone", {
            type: "tel",
            autoComplete: "tel",
            defaultValue: contact?.phone,
          })}
          {!contact &&
            input(
              "password",
              {
                type: "password",
                autoComplete: "new-password",
                minLength: 8,
                required: true,
              },
              t("passwordHelp")
            )}
        </div>
      </fieldset>

      <fieldset
        disabled={pending}
        className="min-w-0 border-t border-mist pt-4"
      >
        <legend className="label-eyebrow pr-3">{t("business")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="min-w-0 space-y-1.5 sm:col-span-2">
            <span
              id="application-inquiry_types-label"
              className="block text-sm font-medium"
            >
              {t("fields.inquiry_types")}
            </span>
            <div
              role="group"
              aria-labelledby="application-inquiry_types-label"
              aria-describedby={
                errors.inquiry_types
                  ? "application-inquiry_types-help application-inquiry_types-error"
                  : "application-inquiry_types-help"
              }
              className="flex flex-wrap gap-6 pt-1"
            >
              {inquiryTypes.map((type) => {
                const checked = selectedInquiryTypes.includes(type)
                return (
                  <label
                    key={type}
                    className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink"
                  >
                    <input
                      type="checkbox"
                      name="inquiry_types"
                      value={type}
                      checked={checked}
                      onChange={() => toggleInquiryType(type)}
                      className="h-4 w-4 border border-ink-muted"
                    />
                    <span>{t(`inquiryTypes.${type}`)}</span>
                  </label>
                )
              })}
            </div>
            <p
              id="application-inquiry_types-help"
              className="text-xs text-ink-muted"
            >
              {t("inquiryTypesHelp")}
            </p>
            {errors.inquiry_types && (
              <p
                id="application-inquiry_types-error"
                className="text-sm text-ember"
              >
                {t(`errors.${errors.inquiry_types as ErrorCode}`)}
              </p>
            )}
          </div>
          <ApplicationAddressField
            fields={address}
            onChange={setAddress}
            footer={invitedRequiredFields.map(
              (field) =>
                errors[field] && (
                  <p key={field} className="text-sm text-ember">
                    {t(`fields.${field}`)}:{" "}
                    {t(`errors.${errors[field] as ErrorCode}`)}
                  </p>
                )
            )}
            fallback={
              <>
                {input("name", {
                  autoComplete: "organization",
                  value: address.name,
                  onChange: (event) => setAddress({ ...address, name: event.target.value }),
                })}
                {renderField("country", (props) => (
                  <select
                    {...props}
                    className={fieldClass}
                    autoComplete="country"
                    value={country}
                    onChange={(event) => setAddress({ ...address, country: event.target.value })}
                  >
                    {applicationCountries.map((code) => (
                      <option key={code} value={code}>
                        {t(`countries.${code}`)}
                      </option>
                    ))}
                  </select>
                ))}
                {input("address", {
                  autoComplete: "street-address",
                  value: address.address,
                  onChange: (event) => setAddress({ ...address, address: event.target.value }),
                })}
                {input("city", {
                  autoComplete: "address-level2",
                  value: address.city,
                  onChange: (event) => setAddress({ ...address, city: event.target.value }),
                })}
                {input("state", {
                  autoComplete: "address-level1",
                  value: address.state,
                  onChange: (event) => setAddress({ ...address, state: event.target.value }),
                })}
                {input("zip", {
                  autoComplete: "postal-code",
                  value: address.zip,
                  onChange: (event) => setAddress({ ...address, zip: event.target.value }),
                })}
              </>
            }
          />
          {renderField("business_type", (props) => (
            <select
              {...props}
              className={fieldClass}
              value={businessType}
              onChange={(event) => setBusinessType(event.target.value)}
            >
              <option value="">{t("selectBusiness")}</option>
              {businessTypes.map((type) => (
                <option key={type} value={type}>
                  {t(`types.${type}`)}
                </option>
              ))}
            </select>
          ))}
          {requiresBusinessFields
            ? renderField(
                "company_phone",
                // Not `required`: the contact phone counts as well.
                (props) => (
                  <input
                    {...props}
                    className={fieldClass}
                    type="tel"
                    maxLength={40}
                    autoComplete="work tel"
                  />
                ),
                t("businessPhoneHelp"),
                t("fields.company_phone_invited"),
                true
              )
            : input("company_phone", {
                type: "tel",
                maxLength: 40,
                autoComplete: "work tel",
              })}
          {input(
            "website_or_social",
            { defaultValue: prefill?.website_or_social ?? undefined },
            t("websiteHelp")
          )}
          {input("expected_monthly_volume", {}, t("volumeHelp"))}
          {country === "us" && input("us_ein", { maxLength: 20 }, t("einHelp"))}
          {country === "ca" &&
            input("ca_gst_hst_number", { maxLength: 30 }, t("gstHstHelp"))}
          {country === "us" &&
            businessType === "shop" &&
            input(
              "resale_certificate",
              {
                type: "file",
                accept: certificateTypes.join(","),
                onChange: ({ currentTarget }) => {
                  const file = currentTarget.files?.[0]
                  const error = file && getCertificateError(file)
                  currentTarget.setCustomValidity(
                    error ? t(`errors.${error}`) : ""
                  )
                  if (error) currentTarget.reportValidity()
                },
              },
              t("certificateHelp")
            )}
        </div>
      </fieldset>
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="text-sm text-ember">
          {t("checkFields")}
        </p>
      )}
      {message && (
        <p role="alert" className="text-sm text-ember">
          {t(message)}{" "}
          {(message === "signInFirst" || message === "signInFirstInvited") && (
            <LocalizedClientLink href="/account" className="underline">
              {t("signIn")}
            </LocalizedClientLink>
          )}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-ink">
        {t(pending ? "submitting" : "submit")}
      </button>
    </form>
  )
}
