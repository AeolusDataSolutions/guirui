/**
 * The feature flag is off. Callers must not reveal whether an email exists.
 */
export class SubscriptionSignInDisabledError extends Error {
  constructor() {
    super("Subscription email sign-in is disabled")
    this.name = "SubscriptionSignInDisabledError"
  }
}

/**
 * The request is valid but must not produce a token (unknown challenge, used
 * code, privileged identity, duplicate ownership, ...). The route answers with
 * the same generic 401 as a wrong code.
 */
export class SubscriptionSignInRejectedError extends Error {
  constructor() {
    super("Subscription email sign-in was rejected")
    this.name = "SubscriptionSignInRejectedError"
  }
}

/**
 * Shared state or email delivery is unavailable. This is always fail-closed:
 * no challenge and no token may be produced.
 */
export class SubscriptionSignInUnavailableError extends Error {
  constructor() {
    super("Subscription email sign-in is unavailable")
    this.name = "SubscriptionSignInUnavailableError"
  }
}
