type SessionLike = {
  provider_id?: string | null
  status?: string | null
  amount?: number | string | null
  data?: Record<string, unknown> | null
}

type CartLike = {
  total?: number | string | null
  payment_collection?: { payment_sessions?: SessionLike[] | null } | null
}

const sameAmount = (a: unknown, b: unknown): boolean => {
  const left = Number(a)
  const right = Number(b)
  return (
    Number.isFinite(left) && Number.isFinite(right) && Math.abs(left - right) < 0.005
  )
}

/**
 * The client secret of a pending session for `providerId` that can be
 * confirmed as is: its amount equals the cart total (a stale one must not be
 * charged), and for subscription carts it already saves the card for
 * renewals. Null means a new session is needed.
 */
export const reusableClientSecret = (
  cart: CartLike | null | undefined,
  providerId: string,
  { requireSavedCard = false }: { requireSavedCard?: boolean } = {}
): string | null => {
  const sessions = cart?.payment_collection?.payment_sessions ?? []
  for (const session of sessions) {
    if (session.provider_id !== providerId || session.status !== "pending") {
      continue
    }
    const secret = session.data?.client_secret
    if (typeof secret !== "string" || !secret) {
      continue
    }
    if (!sameAmount(session.amount, cart?.total)) {
      continue
    }
    if (
      requireSavedCard &&
      (session.data?.setup_future_usage !== "off_session" ||
        !session.data?.customer)
    ) {
      continue
    }
    return secret
  }
  return null
}
