import { Metadata } from "next"

import ProfilePhone from "@modules/account/components/profile-phone"
import ProfileBillingAddress from "@modules/account/components/profile-billing-address"
import ProfileEmail from "@modules/account/components/profile-email"
import ProfileName from "@modules/account/components/profile-name"
import ProfilePassword from "@modules/account/components/profile-password"
import { notFound } from "next/navigation"
import { listRegions } from "@lib/data/regions"
import { retrieveCustomer } from "@lib/data/customer"
import { profileName } from "@lib/data/profile-name"

export const metadata: Metadata = {
  title: "Profile | Guirui Matcha",
  description: "View and edit your Guirui Matcha profile.",
}

export default async function Profile() {
  const [customer, regions] = await Promise.all([
    retrieveCustomer(),
    listRegions(),
  ])

  if (!customer || !regions) {
    notFound()
  }

  return (
    <div className="w-full" data-testid="profile-page-wrapper">
      <div className="mb-8 pb-6 border-b border-mist flex flex-col gap-y-2">
        <h1 className="display text-storefront-section small:text-storefront-display">Profile</h1>
        <p className="font-sans text-sm leading-relaxed text-ink-soft max-w-2xl mt-1">
          View and update your profile information, including your name, phone
          number, billing address, and password.
        </p>
      </div>
      <div className="flex flex-col gap-y-8 w-full">
        <ProfileName customer={await profileName(customer)} />
        <Divider />
        <ProfileEmail customer={customer} />
        <Divider />
        <ProfilePhone customer={customer} />
        <Divider />
        <ProfilePassword customer={customer} />
        <Divider />
        <ProfileBillingAddress customer={customer} regions={regions} />
      </div>
    </div>
  )
}

const Divider = () => {
  return <div className="w-full h-px bg-mist" />
}
