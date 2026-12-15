import { retrieveCustomer } from "@/lib/data/customer"
import { listRegions } from "@/lib/data/regions"
import ProfileCard from "@/modules/account/components/profile-card"
import SecurityCard from "@/modules/account/components/security-card"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Profile",
  description: "View and edit your Guirui Matcha Wholesale profile.",
}

export default async function Profile() {
  const customer = await retrieveCustomer()
  const regions = await listRegions()

  if (!customer || !regions) {
    notFound()
  }

  return (
    <div className="w-full" data-testid="profile-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-2 border-b border-mist pb-6">
        <h1 className="display text-storefront-section small:text-storefront-display">
          Profile
        </h1>
        <p className="mt-1 max-w-2xl font-sans text-sm leading-relaxed text-ink-soft">
          View and update your account details, contact information, and
          password.
        </p>
      </div>
      <div className="flex flex-col gap-y-10">
        <section className="flex flex-col gap-y-4">
          <h2 className="editorial-heading text-storefront-mobile-heading">
            Details
          </h2>
          <ProfileCard customer={customer} />
        </section>
        <section className="flex flex-col gap-y-4">
          <h2 className="editorial-heading text-storefront-mobile-heading">
            Security
          </h2>
          <SecurityCard customer={customer} />
        </section>
      </div>
    </div>
  )
}
