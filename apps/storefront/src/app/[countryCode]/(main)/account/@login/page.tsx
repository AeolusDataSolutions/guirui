import { Metadata } from "next"

import { isSubscriptionEmailSignInEnabled } from "@lib/data/subscription-sign-in-flag"
import { isSubscriptionsEnabled } from "@lib/util/subscriptions"
import LoginTemplate from "@modules/account/templates/login-template"
import { LOGIN_VIEW } from "@modules/account/login-view"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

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

  const login = <LoginTemplate key={initialView} initialView={initialView} />

  if (
    initialView !== LOGIN_VIEW.SIGN_IN ||
    !isSubscriptionsEnabled() ||
    !isSubscriptionEmailSignInEnabled()
  ) {
    return login
  }

  return (
    <div className="w-full">
      {login}
      <div className="text-center font-sans text-sm">
        <LocalizedClientLink
          href="/account/subscriptions"
          className="underline underline-offset-4 hover:text-matcha"
        >
          Manage subscriptions with an email code
        </LocalizedClientLink>
      </div>
    </div>
  )
}
