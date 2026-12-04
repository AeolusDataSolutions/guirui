import { Metadata } from "next"

import LoginTemplate from "@modules/account/templates/login-template"
import { LOGIN_VIEW } from "@modules/account/login-view"

export const metadata: Metadata = {
  title: "Sign in | Guirui Matcha",
  description: "Sign in to your Guirui Matcha account.",
}

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>
}) {
  const { view } = await searchParams
  const initialView = view === LOGIN_VIEW.REGISTER ? LOGIN_VIEW.REGISTER : LOGIN_VIEW.SIGN_IN

  return <LoginTemplate key={initialView} initialView={initialView} />
}
