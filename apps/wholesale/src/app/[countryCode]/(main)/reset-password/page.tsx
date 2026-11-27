import ResetPasswordForm from "@/modules/account/components/reset-password"
import { getTranslations } from "next-intl/server"

export async function generateMetadata() {
  const t = await getTranslations("PasswordReset")
  return { title: t("requestTitle"), description: t("requestDescription") }
}

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ token?: string | string[] }>
}) {
  const [{ countryCode }, { token }] = await Promise.all([params, searchParams])
  const cleanToken = typeof token === "string" ? token.trim() || null : null

  return (
    <div className="content-container flex justify-center py-12 small:py-16">
      <ResetPasswordForm token={cleanToken} countryCode={countryCode} />
    </div>
  )
}
