import LoginTemplate from "@/modules/account/templates/login-template"
import { getTranslations } from "next-intl/server"

export async function generateMetadata() {
  const t = await getTranslations("Login")
  return { title: t("title") }
}

export default async function Login({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params
  return <LoginTemplate countryCode={countryCode} />
}
