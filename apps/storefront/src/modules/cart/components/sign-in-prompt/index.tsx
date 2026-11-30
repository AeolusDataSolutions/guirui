import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const SignInPrompt = () => {
  return (
    <div className="border-b border-mist pb-6 flex flex-col xsmall:flex-row xsmall:items-center justify-between gap-4">
      <div>
        <Eyebrow>Member Access</Eyebrow>
        <h2 className="editorial-heading mt-1 text-storefront-mobile-heading">
          Already have an account?
        </h2>
        <p className="font-sans text-sm text-ink-soft mt-1">
          Sign in for a better experience.
        </p>
      </div>
      <div>
        <LocalizedClientLink href="/account">
          <button
            type="button"
            className="btn-secondary whitespace-nowrap"
            data-testid="sign-in-button"
          >
            Sign in
          </button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default SignInPrompt
