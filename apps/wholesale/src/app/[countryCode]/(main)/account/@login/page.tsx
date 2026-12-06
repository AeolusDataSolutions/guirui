import { safeReturnPath } from "@/lib/util/catalog-access"
import LoginTemplate from "@/modules/account/templates/login-template"
import { getTranslations } from "next-intl/server"

export async function generateMetadata() {
  const t = await getTranslations("Login")
  return { title: t("title"), description: t("catalogNote") }
}

export default async function Login({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ next?: string | string[] }>
}) {
  const [{ countryCode }, { next }] = await Promise.all([params, searchParams])
  return (
    <LoginTemplate countryCode={countryCode} returnTo={safeReturnPath(next)} />
  )
}
