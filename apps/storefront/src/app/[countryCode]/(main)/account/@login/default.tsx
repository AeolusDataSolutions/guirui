import LoginTemplate from "@modules/account/templates/login-template"

/**
 * Fallback for account deep links whose login slot has no matching page. A
 * signed-out visitor sees the ordinary sign-in/registration view instead of a
 * 404, while the account layout keeps choosing dashboard vs login.
 */
export default function DefaultLogin() {
  return <LoginTemplate />
}
