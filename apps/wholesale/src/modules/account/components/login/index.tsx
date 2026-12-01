"use client"

import { login } from "@/lib/data/customer"
import Input from "@/modules/common/components/input"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useTranslations } from "next-intl"
import { useActionState } from "react"

export default function Login({
  countryCode,
  returnTo,
}: {
  countryCode: string
  returnTo: string | null
}) {
  const t = useTranslations("Login")
  const [error, formAction, pending] = useActionState(
    login.bind(null, countryCode),
    null
  )

  return (
    <div className="w-full max-w-sm space-y-6" data-testid="login-page">
      <h1 className="display text-4xl">{t("title")}</h1>
      {returnTo && <p className="text-ink-soft">{t("catalogNote")}</p>}
      <form action={formAction} className="space-y-4">
        {returnTo && <input type="hidden" name="next" value={returnTo} />}
        <Input
          label={t("email")}
          name="email"
          type="email"
          autoComplete="email"
          required
          data-testid="email-input"
        />
        <Input
          label={t("password")}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          data-testid="password-input"
        />
        <LocalizedClientLink
          href="/reset-password"
          className="inline-block text-sm underline"
        >
          {t("forgotPassword")}
        </LocalizedClientLink>
        {error && (
          <p role="alert" className="text-sm text-ember">
            {t(error)}
          </p>
        )}
        <button
          type="submit"
          className="btn-ink w-full"
          disabled={pending}
          data-testid="sign-in-button"
        >
          {t(pending ? "signingIn" : "title")}
        </button>
      </form>
      <div className="border-t border-mist pt-6 text-sm">
        <LocalizedClientLink href="/apply" className="underline">
          {t("apply")}
        </LocalizedClientLink>
      </div>
    </div>
  )
}
