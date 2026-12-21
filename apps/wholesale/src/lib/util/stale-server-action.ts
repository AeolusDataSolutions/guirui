export const SESSION_EXPIRED_MESSAGE =
  "Your session has expired. Refresh the page to continue."

/**
 * True when a server action call failed because the page was loaded before a
 * deploy and the action id no longer exists on the server.
 */
export function isStaleServerActionError(err: unknown): boolean {
  if (!(err instanceof Error)) {
    return false
  }
  const message = err.message
  return (
    (message.includes("Server Action") &&
      message.includes("was not found on the server")) ||
    message.includes("Failed to find Server Action") ||
    message.includes("failed-to-find-server-action")
  )
}

/** Message to show a shopper for an error caught from a server action call. */
export function checkoutErrorMessage(err: unknown, fallback: string): string {
  if (isStaleServerActionError(err)) {
    return SESSION_EXPIRED_MESSAGE
  }
  return err instanceof Error ? err.message : fallback
}
