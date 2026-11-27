"use client"

import {
  completePasswordReset,
  requestPasswordReset,
} from "@/lib/data/password-reset"
import Input from "@/modules/common/components/input"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useTranslations } from "next-intl"
import { useActionState } from "react"
import { emailFromResetToken, MIN_PASSWORD_LENGTH } from "./validation"

export default function ResetPasswordForm({
  token,
  countryCode,
}: {
  token: string | null
  countryCode: string
}) {
  return token ? (
    <NewPasswordForm token={token} />
  ) : (
    <RequestResetForm countryCode={countryCode} />
  )
}

function RequestResetForm({ countryCode }: { countryCode: string }) {
  const t = useTranslations("PasswordReset")
  const [message, formAction, pending] = useActionState(
    requestPasswordReset,
    null
  )
  const error = message?.state === "error" ? message : null

  return (
    <div
      className="w-full max-w-sm space-y-6"
      data-testid="reset-password-request"
    >
      <h1 className="display text-4xl">{t("requestTitle")}</h1>
      {message?.state === "sent" ? (
        <p role="status">{t("sent")}</p>
      ) : (
        <>
          <p>{t("requestDescription")}</p>
          <form className="space-y-4" action={formAction}>
            <input type="hidden" name="country_code" value={countryCode} />
            <Input
              label={t("email")}
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={error?.email ?? ""}
              required
              data-testid="reset-email-input"
            />
            {error && (
              <p role="alert" className="text-sm text-ember">
                {t(error.error)}
              </p>
            )}
            <button
              type="submit"
              disabled={pending}
              className="btn-ink w-full"
              data-testid="reset-request-button"
            >
              {t("send")}
            </button>
          </form>
        </>
      )}
      <LocalizedClientLink
        href="/account"
        className="inline-block text-sm underline"
      >
        {t("signIn")}
      </LocalizedClientLink>
    </div>
  )
}

function NewPasswordForm({ token }: { token: string }) {
  const t = useTranslations("PasswordReset")
  const [message, formAction, pending] = useActionState(
    completePasswordReset,
    null
  )
  const error = message?.state === "error" ? message : null

  if (message?.state === "updated") {
    return (
      <div
        className="w-full max-w-sm space-y-6"
        data-testid="reset-password-done"
      >
        <h1 className="display text-4xl">{t("updatedTitle")}</h1>
        <p role="status">{t("updated")}</p>
        <LocalizedClientLink
          href="/account"
          className="inline-block text-sm underline"
        >
          {t("signIn")}
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div className="w-full max-w-sm space-y-6" data-testid="reset-password-new">
      <h1 className="display text-4xl">{t("newTitle")}</h1>
      <p>{t("newDescription")}</p>
      <form className="space-y-4" action={formAction}>
        <input type="hidden" name="token" value={token} />
        <Input
          label={t("email")}
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={error?.email ?? emailFromResetToken(token)}
          required
          data-testid="reset-new-email-input"
        />
        <Input
          label={t("password")}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
          data-testid="reset-new-password-input"
        />
        <Input
          label={t("confirm")}
          name="confirm_password"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
          data-testid="reset-confirm-password-input"
        />
        {error && (
          <p role="alert" className="text-sm text-ember">
            {t(error.error)}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="btn-ink w-full"
          data-testid="reset-new-button"
        >
          {t("save")}
        </button>
      </form>
      <LocalizedClientLink
        href="/reset-password"
        className="inline-block text-sm underline"
      >
        {t("requestAnother")}
      </LocalizedClientLink>
    </div>
  )
}
