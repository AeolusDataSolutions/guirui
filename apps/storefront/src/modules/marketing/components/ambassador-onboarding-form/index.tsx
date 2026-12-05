"use client"

import { brand } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  completeAmbassadorOnboarding,
  type AmbassadorInviteCompleted,
  type AmbassadorInviteData,
  type OnboardingFormState,
} from "@lib/data/ambassador-onboarding"
import { STRIPE_APPEARANCE, stripeForRegion } from "@lib/stripe"
import {
  mapStripeAddressToMedusa,
  toStripeAddressDefaults,
  type MedusaAddressFields,
} from "@lib/util/stripe-address"
import { AddressElement, Elements } from "@stripe/react-stripe-js"
import {
  FormEvent,
  startTransition,
  useActionState,
  useMemo,
  useState,
} from "react"

const initialState: OnboardingFormState = { status: "idle" }
const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,31}$/
const ELEMENTS_OPTIONS = { appearance: STRIPE_APPEARANCE }

const fieldClass = "storefront-field w-full px-3 py-2.5 text-base"
const labelClass = "text-storefront-small font-medium text-ink"

const HIDDEN_ADDRESS_KEYS: readonly (keyof MedusaAddressFields)[] = [
  "first_name",
  "last_name",
  "address_1",
  "address_2",
  "city",
  "province",
  "postal_code",
  "country_code",
]

function splitApplicantName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { first: "", last: "" }
  if (parts.length === 1) return { first: parts[0], last: "" }
  return { first: parts[0], last: parts.slice(1).join(" ") }
}

function CompletedView({
  ambassador,
  email,
}: {
  ambassador: AmbassadorInviteCompleted
  email: string
}) {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null)

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedUrl(url)
      setTimeout(() => setCopiedUrl((cur) => (cur === url ? null : cur)), 2000)
    } catch {
      setCopiedUrl(null)
    }
  }

  return (
    <div
      className="flex flex-col gap-6 border border-hairline bg-paper p-6 small:p-8"
      data-testid="ambassador-onboarding-complete"
    >
      <div className="flex flex-col gap-2">
        <h2 className="display text-storefront-section text-ink">
          You&rsquo;re all set.
        </h2>
        <p className="text-storefront-small text-ink-soft">
          Your referral code is active. We&rsquo;ve sent your welcome email to{" "}
          {email} and will ship your starter tin soon.
        </p>
      </div>

      <div className="flex flex-col gap-3 border-t border-hairline pt-4">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-storefront-small text-ink-muted">Your code</span>
          <span className="font-mono text-base font-semibold text-ink">
            {ambassador.code}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-storefront-small text-ink-muted">Payout email</span>
          <span className="text-storefront-small text-ink break-all">
            {ambassador.payout_to}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-hairline pt-4">
        <span className="text-storefront-small font-medium text-ink">
          Your referral links
        </span>
        {ambassador.share_links.map(({ country, url }) => (
          <div
            key={country}
            className="flex flex-wrap items-center justify-between gap-3 border border-hairline px-3 py-2"
          >
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-xs text-ink-muted">{country}</span>
              <span className="text-storefront-small text-ink break-all">
                {url}
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyLink(url)}
              className="btn-ink shrink-0"
            >
              {copiedUrl === url ? "Copied" : `Copy ${country}`}
            </button>
          </div>
        ))}
      </div>
      <div className="border-t border-hairline pt-4 text-storefront-small text-ink-soft">
        Bookmark or visit{" "}
        <LocalizedClientLink
          href="/ambassadors/status"
          className="underline underline-offset-4 text-ink"
        >
          Check your referrals and payouts
        </LocalizedClientLink>{" "}
        anytime to view your accrued balance.
      </div>
    </div>
  )
}

export default function AmbassadorOnboardingForm({
  token,
  invite,
}: {
  token: string
  invite: AmbassadorInviteData
}) {
  const actionFn = useMemo(
    () => completeAmbassadorOnboarding.bind(null, token),
    [token]
  )
  const [state, action, pending] = useActionState(actionFn, initialState)

  const initialName = splitApplicantName(invite.application.name)
  const countryLower = invite.application.country.toLowerCase()
  const currencyCode = invite.application.country === "CA" ? "cad" : "usd"

  const [code, setCode] = useState(
    invite.status === "ready" ? invite.suggested_code : invite.ambassador.code
  )
  const [payoutEmail, setPayoutEmail] = useState(invite.application.email)
  const [addressLoadFailed, setAddressLoadFailed] = useState(false)
  const [address, setAddress] = useState<MedusaAddressFields>({
    first_name: initialName.first,
    last_name: initialName.last,
    address_1: "",
    address_2: "",
    city: "",
    province: "",
    postal_code: "",
    country_code: countryLower,
  })

  const stripePromise = useMemo(
    () => stripeForRegion(currencyCode, countryLower),
    [currencyCode, countryLower]
  )
  const allowedCountries = useMemo(
    () => [invite.application.country],
    [invite.application.country]
  )
  const defaultAddressValues = useMemo(
    () => toStripeAddressDefaults(address, allowedCountries),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allowedCountries]
  )
  const addressElementOptions = useMemo(
    () => ({
      mode: "shipping" as const,
      allowedCountries,
      autocomplete: { mode: "automatic" as const },
      display: { name: "split" as const },
      fields: { phone: "never" as const },
      defaultValues: defaultAddressValues,
    }),
    [allowedCountries, defaultAddressValues]
  )

  if (invite.status === "completed") {
    return (
      <CompletedView
        ambassador={invite.ambassador}
        email={invite.application.email}
      />
    )
  }

  if (state.status === "success" && state.ambassador) {
    return (
      <CompletedView
        ambassador={state.ambassador}
        email={invite.application.email}
      />
    )
  }

  const normalizedCode = code.replace(/\s+/g, "").toUpperCase()
  const codeValid = normalizedCode === "" || CODE_PATTERN.test(normalizedCode)
  const previewPath = countryLower === "ca" ? "ca" : "us"

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(() => action(data))
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-8"
      data-testid="ambassador-onboarding-form"
    >
      <div className="flex flex-col gap-2 border border-hairline bg-paper p-5">
        <div className="flex justify-between gap-4 text-storefront-small">
          <span className="text-ink-muted">Name</span>
          <span className="text-ink">{invite.application.name}</span>
        </div>
        <div className="flex justify-between gap-4 text-storefront-small">
          <span className="text-ink-muted">Email</span>
          <span className="text-ink break-all">{invite.application.email}</span>
        </div>
        <div className="flex justify-between gap-4 text-storefront-small">
          <span className="text-ink-muted">Country</span>
          <span className="text-ink">
            {invite.application.country === "CA" ? "Canada" : "United States"}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="onboarding-code" className={labelClass}>
          1. Choose your referral code
        </label>
        <input
          id="onboarding-code"
          name="code"
          required
          maxLength={32}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\s+/g, "").toUpperCase())}
          className={`${fieldClass} font-mono`}
          data-testid="onboarding-code-input"
        />
        <p className="text-storefront-small text-ink-muted">
          3 to 32 characters: letters, digits, _ or -. Preview link:{" "}
          <code>
            {brand.domain}/{previewPath}?ref={normalizedCode || "YOURCODE"}
          </code>
        </p>
        {!codeValid && (
          <p role="alert" className="text-storefront-small text-ember">
            Code must be 3 to 32 characters: letters, digits, _ or -, starting
            with a letter or digit.
          </p>
        )}
        {state.codeError && (
          <p role="alert" className="text-storefront-small text-ember">
            {state.codeError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="onboarding-payout-email" className={labelClass}>
          2. Payout email ({invite.payout_method})
        </label>
        <input
          id="onboarding-payout-email"
          name="payout_email"
          type="email"
          required
          maxLength={254}
          value={payoutEmail}
          onChange={(e) => setPayoutEmail(e.target.value)}
          className={fieldClass}
          data-testid="onboarding-payout-input"
        />
        <p className="text-storefront-small text-ink-muted">
          We pay monthly by {invite.payout_method} once your balance reaches{" "}
          {invite.payout_threshold} (after each order&rsquo;s 30-day return
          window closes).
          {invite.application.country === "US"
            ? " For US ambassadors, we will send a secure W-9 link before your first payout."
            : ""}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <span className={labelClass}>3. Starter tin shipping address</span>
        {stripePromise && !addressLoadFailed ? (
          <div data-testid="onboarding-stripe-address">
            <Elements
              stripe={stripePromise}
              options={ELEMENTS_OPTIONS}
            >
              <AddressElement
                options={addressElementOptions}
                onChange={(event) => {
                  setAddress(mapStripeAddressToMedusa(event.value))
                }}
                onLoadError={() => setAddressLoadFailed(true)}
              />
            </Elements>
            {HIDDEN_ADDRESS_KEYS.map((key) => (
              <input
                key={key}
                type="hidden"
                name={`shipping_address.${key}`}
                value={address[key]}
              />
            ))}
          </div>
        ) : (
          <div
            className="grid gap-4 small:grid-cols-2"
            data-testid="onboarding-manual-address"
          >
            <input
              type="hidden"
              name="shipping_address.country_code"
              value={countryLower}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ship-first-name" className="text-xs text-ink-muted">
                First name
              </label>
              <input
                id="ship-first-name"
                name="shipping_address.first_name"
                required
                value={address.first_name}
                onChange={(e) =>
                  setAddress((cur) => ({ ...cur, first_name: e.target.value }))
                }
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ship-last-name" className="text-xs text-ink-muted">
                Last name
              </label>
              <input
                id="ship-last-name"
                name="shipping_address.last_name"
                required
                value={address.last_name}
                onChange={(e) =>
                  setAddress((cur) => ({ ...cur, last_name: e.target.value }))
                }
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col gap-1.5 small:col-span-2">
              <label htmlFor="ship-address-1" className="text-xs text-ink-muted">
                Street address
              </label>
              <input
                id="ship-address-1"
                name="shipping_address.address_1"
                required
                value={address.address_1}
                onChange={(e) =>
                  setAddress((cur) => ({ ...cur, address_1: e.target.value }))
                }
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col gap-1.5 small:col-span-2">
              <label htmlFor="ship-address-2" className="text-xs text-ink-muted">
                Apartment, suite, etc. (optional)
              </label>
              <input
                id="ship-address-2"
                name="shipping_address.address_2"
                value={address.address_2}
                onChange={(e) =>
                  setAddress((cur) => ({ ...cur, address_2: e.target.value }))
                }
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ship-city" className="text-xs text-ink-muted">
                City
              </label>
              <input
                id="ship-city"
                name="shipping_address.city"
                required
                value={address.city}
                onChange={(e) =>
                  setAddress((cur) => ({ ...cur, city: e.target.value }))
                }
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ship-province" className="text-xs text-ink-muted">
                {invite.application.country === "CA" ? "Province" : "State"}
              </label>
              <input
                id="ship-province"
                name="shipping_address.province"
                required
                value={address.province}
                onChange={(e) =>
                  setAddress((cur) => ({ ...cur, province: e.target.value }))
                }
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ship-postal" className="text-xs text-ink-muted">
                {invite.application.country === "CA" ? "Postal code" : "ZIP code"}
              </label>
              <input
                id="ship-postal"
                name="shipping_address.postal_code"
                required
                value={address.postal_code}
                onChange={(e) =>
                  setAddress((cur) => ({ ...cur, postal_code: e.target.value }))
                }
                className={fieldClass}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 border border-hairline bg-paper p-5">
        <span className={labelClass}>4. Pilot terms</span>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-storefront-small text-ink-soft">
          <li>
            Your friends get 15% off their first retail order (once per email
            address). You earn 15% of their net product subtotal after
            discounts, excluding shipping, tax, returns, and your own orders.
          </li>
          <li>
            Payouts run monthly once orders clear the 30-day return window,
            starting at {invite.payout_threshold} via {invite.payout_method}.
          </li>
          <li>
            Always disclose you are an ambassador (such as #ad or
            #GuiruiAmbassador) where people see it before clicking.
          </li>
          <li>
            Talk about taste, origin, and preparation only — do not make health
            claims or call the tea organic, lab-tested, or stone-ground.
          </li>
          <li>
            Keep your code off coupon sites, paid search ads on Guirui&rsquo;s
            name, and bulk messages. Either side may end participation with 30
            days&rsquo; notice.
          </li>
        </ul>
        <label className="mt-2 flex items-start gap-3 text-storefront-small text-ink cursor-pointer">
          <input
            type="checkbox"
            name="terms_accepted"
            required
            className="mt-1 h-4 w-4 accent-ink"
            data-testid="onboarding-terms-checkbox"
          />
          <span>I have read and agree to the Guirui ambassador pilot terms.</span>
        </label>
      </div>

      <div aria-live="polite">
        {state.status === "error" && state.message && (
          <p role="alert" className="text-storefront-small text-ember">
            {state.message}
          </p>
        )}
      </div>

      <div>
        <button
          type="submit"
          disabled={pending}
          className="btn-ink"
          data-testid="onboarding-submit"
        >
          {pending ? "Activating..." : "Activate my referral code"}
        </button>
      </div>
    </form>
  )
}
