type AmbassadorLike = {
  id: string
  name: string
  email: string
  country: string
  code: string
  promotion_id: string
  payout_email?: string | null
  status: string
  notes?: string | null
  created_at?: Date | string | null
  updated_at?: Date | string | null
}

/** The ambassador as the admin API returns it. */
export function ambassadorView(ambassador: AmbassadorLike, promotionStatus: string | null) {
  return {
    id: ambassador.id,
    name: ambassador.name,
    email: ambassador.email,
    country: ambassador.country,
    code: ambassador.code,
    promotion_id: ambassador.promotion_id,
    promotion_status: promotionStatus,
    payout_email: ambassador.payout_email ?? null,
    payout_to: ambassador.payout_email?.trim() || ambassador.email,
    status: ambassador.status,
    notes: ambassador.notes ?? null,
    created_at: ambassador.created_at ?? null,
    updated_at: ambassador.updated_at ?? null,
  }
}
