import { type MedusaAddressFields } from "@/lib/util/stripe-address"
import CountrySelect from "@/modules/checkout/components/country-select"
import StripeAddressField from "@/modules/checkout/components/stripe-address-field"
import Input from "@/modules/common/components/input"
import { B2BCart } from "@/types"
import React, { useState } from "react"

function getBillingFields(cart: B2BCart | null) {
  const address = cart?.billing_address
  return {
    "billing_address.first_name": address?.first_name ?? "",
    "billing_address.last_name": address?.last_name ?? "",
    "billing_address.address_1": address?.address_1 ?? "",
    "billing_address.address_2": address?.address_2 ?? "",
    "billing_address.company": address?.company ?? cart?.company?.name ?? "",
    "billing_address.postal_code": address?.postal_code ?? "",
    "billing_address.city": address?.city ?? "",
    "billing_address.country_code": address?.country_code ?? "",
    "billing_address.province": address?.province ?? "",
    "billing_address.phone": address?.phone ?? "",
  }
}

const BillingAddressForm = ({ cart }: { cart: B2BCart | null }) => {
  const [formData, setFormData] = useState(() => getBillingFields(cart))
  const billingKey = cart?.billing_address
    ? JSON.stringify(getBillingFields(cart))
    : ""
  const [previousBillingKey, setPreviousBillingKey] = useState(billingKey)
  const [resetKey, setResetKey] = useState(0)

  if (previousBillingKey !== billingKey) {
    setPreviousBillingKey(billingKey)
    if (cart?.billing_address) {
      setFormData(getBillingFields(cart))
      setResetKey((k) => k + 1)
    }
  }

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLInputElement | HTMLSelectElement
    >
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  const handleStripeChange = (next: MedusaAddressFields) => {
    setFormData((previous) => ({
      ...previous,
      "billing_address.first_name": next.first_name,
      "billing_address.last_name": next.last_name,
      "billing_address.address_1": next.address_1,
      "billing_address.address_2": next.address_2,
      "billing_address.city": next.city,
      "billing_address.province": next.province,
      "billing_address.postal_code": next.postal_code,
      "billing_address.country_code": next.country_code,
    }))
  }

  const addressFields: MedusaAddressFields = {
    first_name: formData["billing_address.first_name"],
    last_name: formData["billing_address.last_name"],
    address_1: formData["billing_address.address_1"],
    address_2: formData["billing_address.address_2"],
    city: formData["billing_address.city"],
    province: formData["billing_address.province"],
    postal_code: formData["billing_address.postal_code"],
    country_code: formData["billing_address.country_code"],
  }

  const manualInputs = (
    <div className="grid grid-cols-2 gap-4">
      <Input
        label="First name"
        name="billing_address.first_name"
        autoComplete="given-name"
        value={formData["billing_address.first_name"]}
        onChange={handleChange}
        required
        data-testid="billing-first-name-input"
      />
      <Input
        label="Last name"
        name="billing_address.last_name"
        autoComplete="family-name"
        value={formData["billing_address.last_name"]}
        onChange={handleChange}
        required
        data-testid="billing-last-name-input"
      />
      <Input
        label="Address"
        name="billing_address.address_1"
        autoComplete="address-line1"
        value={formData["billing_address.address_1"]}
        onChange={handleChange}
        required
        data-testid="billing-address-input"
        colSpan={2}
      />
      <Input
        label="Apartment, suite, etc."
        name="billing_address.address_2"
        autoComplete="address-line2"
        value={formData["billing_address.address_2"]}
        onChange={handleChange}
        data-testid="billing-address-2-input"
        colSpan={2}
      />
      <Input
        label="Postal code"
        name="billing_address.postal_code"
        autoComplete="postal-code"
        value={formData["billing_address.postal_code"]}
        onChange={handleChange}
        required
        data-testid="billing-postal-code-input"
        colSpan={2}
      />
      <div className="grid small:grid-cols-3 grid-cols-2 gap-4 col-span-2">
        <Input
          label="City"
          name="billing_address.city"
          autoComplete="address-level2"
          value={formData["billing_address.city"]}
          onChange={handleChange}
          required
          data-testid="billing-city-input"
        />
        <Input
          label="Province"
          name="billing_address.province"
          autoComplete="address-level1"
          value={formData["billing_address.province"]}
          onChange={handleChange}
          required
          data-testid="billing-province-input"
        />
        <CountrySelect
          name="billing_address.country_code"
          autoComplete="country"
          region={cart?.region}
          value={formData["billing_address.country_code"]}
          onChange={handleChange}
          required
          data-testid="billing-country-select"
        />
      </div>
    </div>
  )

  return (
    <div className="flex flex-col gap-4">
      <StripeAddressField
        mode="billing"
        prefix="billing_address"
        cart={cart}
        fields={addressFields}
        resetKey={resetKey}
        onChange={handleStripeChange}
        fallback={manualInputs}
      />
      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Phone"
          name="billing_address.phone"
          autoComplete="tel"
          value={formData["billing_address.phone"]}
          onChange={handleChange}
          required
          data-testid="billing-phone-input"
        />
        <Input
          label="Company name"
          name="billing_address.company"
          value={formData["billing_address.company"]}
          onChange={handleChange}
          autoComplete="organization"
          data-testid="billing-company-input"
        />
      </div>
    </div>
  )
}

export default BillingAddressForm
