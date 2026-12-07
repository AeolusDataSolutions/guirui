import { type MedusaAddressFields } from "@/lib/util/stripe-address"
import AddressSelect from "@/modules/checkout/components/address-select"
import CountrySelect from "@/modules/checkout/components/country-select"
import StripeAddressField from "@/modules/checkout/components/stripe-address-field"
import Input from "@/modules/common/components/input"
import { B2BCart, B2BCustomer } from "@/types"
import { HttpTypes } from "@medusajs/types"
import Container from "@/modules/common/components/panel"
import { mapKeys } from "lodash"
import React, { useMemo, useState } from "react"

function getShippingFields(
  address?: Partial<HttpTypes.StoreCartAddress | HttpTypes.StoreCustomerAddress>
) {
  return {
    "shipping_address.first_name": address?.first_name ?? "",
    "shipping_address.last_name": address?.last_name ?? "",
    "shipping_address.address_1": address?.address_1 ?? "",
    "shipping_address.address_2": address?.address_2 ?? "",
    "shipping_address.company": address?.company ?? "",
    "shipping_address.postal_code": address?.postal_code ?? "",
    "shipping_address.city": address?.city ?? "",
    "shipping_address.country_code": address?.country_code ?? "",
    "shipping_address.province": address?.province ?? "",
    "shipping_address.phone": address?.phone ?? "",
  }
}

const ShippingAddressForm = ({
  customer,
  cart,
}: {
  customer: B2BCustomer | null
  cart: B2BCart | null
}) => {
  const shippingAddress = cart?.shipping_address
  const countriesInRegion = useMemo(
    () => cart?.region?.countries?.map((c) => c.iso_2),
    [cart?.region]
  )

  // check if customer has saved addresses that are in the current region
  const addressesInRegion = useMemo(
    () =>
      customer?.addresses.filter(
        (a) => a.country_code && countriesInRegion?.includes(a.country_code)
      ),
    [customer?.addresses, countriesInRegion]
  )

  const initialAddress = useMemo(() => {
    if (shippingAddress) return shippingAddress
    const defaultSaved =
      addressesInRegion?.find((a) => a.is_default_shipping) ??
      addressesInRegion?.[0]
    if (defaultSaved) return defaultSaved

    const company = cart?.company ?? customer?.employee?.company
    return {
      first_name: customer?.first_name ?? "",
      last_name: customer?.last_name ?? "",
      company: company?.name ?? "",
      address_1: company?.address ?? "",
      city: company?.city ?? "",
      province: company?.state ?? "",
      postal_code: company?.zip ?? "",
      country_code: company?.country?.toLowerCase() ?? "",
      phone: company?.phone ?? customer?.phone ?? "",
    }
  }, [shippingAddress, addressesInRegion, cart?.company, customer])

  const [formData, setFormData] = useState(() => ({
    ...getShippingFields(initialAddress),
    email: "",
  }))
  const shippingKey = shippingAddress
    ? JSON.stringify(getShippingFields(shippingAddress))
    : ""
  const [previousShippingKey, setPreviousShippingKey] = useState(shippingKey)
  const [resetKey, setResetKey] = useState(0)

  if (previousShippingKey !== shippingKey) {
    setPreviousShippingKey(shippingKey)
    if (shippingAddress) {
      setFormData({ ...formData, ...getShippingFields(shippingAddress) })
      setResetKey((k) => k + 1)
    }
  }

  const setFormAddress = (address?: HttpTypes.StoreCustomerAddress) => {
    if (address) {
      setFormData((previous) => ({
        ...previous,
        ...getShippingFields(address),
      }))
      setResetKey((k) => k + 1)
    }
  }

  const handleStripeChange = (next: MedusaAddressFields) => {
    setFormData((previous) => ({
      ...previous,
      "shipping_address.first_name": next.first_name,
      "shipping_address.last_name": next.last_name,
      "shipping_address.address_1": next.address_1,
      "shipping_address.address_2": next.address_2,
      "shipping_address.city": next.city,
      "shipping_address.province": next.province,
      "shipping_address.postal_code": next.postal_code,
      "shipping_address.country_code": next.country_code,
    }))
  }

  const addressFields: MedusaAddressFields = {
    first_name: formData["shipping_address.first_name"],
    last_name: formData["shipping_address.last_name"],
    address_1: formData["shipping_address.address_1"],
    address_2: formData["shipping_address.address_2"],
    city: formData["shipping_address.city"],
    province: formData["shipping_address.province"],
    postal_code: formData["shipping_address.postal_code"],
    country_code: formData["shipping_address.country_code"],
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

  const manualInputs = (
    <div className="grid grid-cols-2 gap-4">
      <Input
        label="First name"
        name="shipping_address.first_name"
        autoComplete="given-name"
        value={formData["shipping_address.first_name"]}
        onChange={handleChange}
        required
        data-testid="shipping-first-name-input"
      />
      <Input
        label="Last name"
        name="shipping_address.last_name"
        autoComplete="family-name"
        value={formData["shipping_address.last_name"]}
        onChange={handleChange}
        required
        data-testid="shipping-last-name-input"
      />
      <Input
        label="Address"
        name="shipping_address.address_1"
        autoComplete="address-line1"
        value={formData["shipping_address.address_1"]}
        onChange={handleChange}
        required
        data-testid="shipping-address-input"
        colSpan={2}
      />
      <Input
        label="Apartment, suite, etc."
        name="shipping_address.address_2"
        autoComplete="address-line2"
        value={formData["shipping_address.address_2"]}
        onChange={handleChange}
        data-testid="shipping-address-2-input"
        colSpan={2}
      />
      <Input
        label="Postal code"
        name="shipping_address.postal_code"
        autoComplete="postal-code"
        value={formData["shipping_address.postal_code"]}
        onChange={handleChange}
        required
        data-testid="shipping-postal-code-input"
        colSpan={2}
      />
      <div className="grid small:grid-cols-3 grid-cols-2 gap-4 col-span-2">
        <Input
          label="City"
          name="shipping_address.city"
          autoComplete="address-level2"
          value={formData["shipping_address.city"]}
          onChange={handleChange}
          required
          data-testid="shipping-city-input"
        />
        <Input
          label="Province"
          name="shipping_address.province"
          autoComplete="address-level1"
          value={formData["shipping_address.province"]}
          onChange={handleChange}
          data-testid="shipping-province-input"
        />
        <CountrySelect
          className="col-span-2"
          name="shipping_address.country_code"
          autoComplete="country"
          region={cart?.region}
          value={formData["shipping_address.country_code"]}
          onChange={handleChange}
          required
          data-testid="shipping-country-select"
        />
      </div>
    </div>
  )

  return (
    <>
      {customer && (addressesInRegion?.length || 0) > 0 && (
        <Container className="mb-6 flex flex-col gap-y-4 p-5">
          <p className="text-small-regular">
            {`Hi ${customer.first_name}, do you want to use one of your saved addresses?`}
          </p>
          <AddressSelect
            addresses={customer.addresses}
            addressInput={mapKeys(formData, (_, key) =>
              key.replace("shipping_address.", "")
            )}
            onSelect={setFormAddress}
          />
        </Container>
      )}
      <div className="flex flex-col gap-4">
        <StripeAddressField
          mode="shipping"
          prefix="shipping_address"
          cart={cart}
          fields={addressFields}
          resetKey={resetKey}
          onChange={handleStripeChange}
          fallback={manualInputs}
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Phone"
            name="shipping_address.phone"
            autoComplete="tel"
            value={formData["shipping_address.phone"]}
            onChange={handleChange}
            required
            data-testid="shipping-phone-input"
          />
          <Input
            label="Company name"
            name="shipping_address.company"
            value={formData["shipping_address.company"]}
            onChange={handleChange}
            autoComplete="organization"
            data-testid="shipping-company-input"
          />
        </div>
      </div>
    </>
  )
}

export default ShippingAddressForm
