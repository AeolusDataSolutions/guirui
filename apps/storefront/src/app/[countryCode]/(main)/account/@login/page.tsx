import { Metadata } from "next"

import LoginTemplate from "@modules/account/templates/login-template"
import { LOGIN_VIEW } from "@modules/account/login-view"

type LoginPageProps = {
  searchParams: Promise<{ view?: string | string[] }>
}

export async function generateMetadata({ searchParams }: LoginPageProps): Promise<Metadata> {
  const { view } = await searchParams

  if (view === LOGIN_VIEW.REGISTER) {
    return {
      title: "Create an account | Guirui Matcha",
      description: "Create your Guirui Matcha account.",
    }
  }

  return {
    title: "Sign in | Guirui Matcha",
    description: "Sign in to your Guirui Matcha account.",
  }
}

export default async function Login({ searchParams }: LoginPageProps) {
  const { view } = await searchParams
  const initialView = view === LOGIN_VIEW.REGISTER ? LOGIN_VIEW.REGISTER : LOGIN_VIEW.SIGN_IN

  return <LoginTemplate key={initialView} initialView={initialView} />
}
