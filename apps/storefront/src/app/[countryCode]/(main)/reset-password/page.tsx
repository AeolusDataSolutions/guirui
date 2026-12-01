import { Metadata } from "next"

import { brand } from "@lib/brand"
import ResetPasswordForm from "@modules/account/components/reset-password"

export const metadata: Metadata = {
  title: `Reset password | ${brand.name}`,
  description: "Request a link to reset your Guirui Matcha account password.",
}

export default async function ResetPasswordPage(props: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ token?: string }>
}) {
  const { countryCode } = await props.params
  const { token } = await props.searchParams
  const cleanToken = typeof token === "string" && token.trim() ? token.trim() : null

  return (
    <div className="bg-paper flex justify-center px-6 py-16 small:py-24">
      <ResetPasswordForm token={cleanToken} countryCode={countryCode} />
    </div>
  )
}
