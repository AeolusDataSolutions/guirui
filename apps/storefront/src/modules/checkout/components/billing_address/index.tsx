import { type MedusaAddressFields } from "@lib/util/stripe-address"
import { HttpTypes } from "@medusajs/types"
import Input from "@modules/common/components/input"
import React, { useState } from "react"
import CountrySelect from "../country-select"
import StripeAddressField from "../stripe-address-field"

const BillingAddress = ({ cart }: { cart: HttpTypes.StoreCart | null }) => {
  const [formData, setFormData] = useState<Record<string, string>>({
    "billing_address.first_name": cart?.billing_address?.first_name || "",
    "billing_address.last_name": cart?.billing_address?.last_name || "",
    "billing_address.address_1": cart?.billing_address?.address_1 || "",
    "billing_address.address_2": cart?.billing_address?.address_2 || "",
    "billing_address.company": cart?.billing_address?.company || "",
    "billing_address.postal_code": cart?.billing_address?.postal_code || "",
    "billing_address.city": cart?.billing_address?.city || "",
    "billing_address.country_code": cart?.billing_address?.country_code || "",
    "billing_address.province": cart?.billing_address?.province || "",
    "billing_address.phone": cart?.billing_address?.phone || "",
  })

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
    setFormData((prev) => ({
      ...prev,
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
    <div className="grid grid-cols-1 xsmall:grid-cols-2 gap-4">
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
      />
      <Input
        label="Apartment, suite, etc."
        name="billing_address.address_2"
        autoComplete="address-line2"
        value={formData["billing_address.address_2"]}
        onChange={handleChange}
        data-testid="billing-address-2-input"
      />
      <Input
        label="Postal code"
        name="billing_address.postal_code"
        autoComplete="postal-code"
        value={formData["billing_address.postal_code"]}
        onChange={handleChange}
        required
        data-testid="billing-postal-input"
      />
      <Input
        label="City"
        name="billing_address.city"
        autoComplete="address-level2"
        value={formData["billing_address.city"]}
        onChange={handleChange}
      />
      <CountrySelect
        label="Country"
        name="billing_address.country_code"
        autoComplete="country"
        region={cart?.region}
        value={formData["billing_address.country_code"]}
        onChange={handleChange}
        required
        data-testid="billing-country-select"
      />
      <Input
        label="State / Province"
        name="billing_address.province"
        autoComplete="address-level1"
        value={formData["billing_address.province"]}
        onChange={handleChange}
        data-testid="billing-province-input"
      />
    </div>
  )

  return (
    <div className="flex flex-col gap-4">
      <StripeAddressField
        mode="billing"
        prefix="billing_address"
        cart={cart}
        fields={addressFields}
        onChange={handleStripeChange}
        fallback={manualInputs}
      />
      <div className="grid grid-cols-1 xsmall:grid-cols-2 gap-4">
        <Input
          label="Company"
          name="billing_address.company"
          value={formData["billing_address.company"]}
          onChange={handleChange}
          autoComplete="organization"
          data-testid="billing-company-input"
        />
        <Input
          label="Phone"
          name="billing_address.phone"
          autoComplete="tel"
          value={formData["billing_address.phone"]}
          onChange={handleChange}
          data-testid="billing-phone-input"
        />
      </div>
    </div>
  )
}

export default BillingAddress
