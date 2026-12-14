export type LinkedSubscription = {
  id: string
  reference?: string | null
  status?: string | null
  frequency_interval?: string | null
  frequency_value?: number | null
  next_renewal_at?: string | Date | null
  created_at?: string | Date | null
  product_snapshot?: { product_title?: string | null; variant_title?: string | null } | null
}

export type AdminOrderSubscription = {
  id: string
  reference: string | null
  status: string | null
  product_title: string | null
  variant_title: string | null
  frequency_interval: string | null
  frequency_value: number | null
  next_renewal_at: string | null
  created_at: string | null
}

const iso = (value?: string | Date | null): string | null => {
  if (!value) return null
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString() : null
}

/** Every subscription linked to the order, oldest first. */
export function toAdminOrderSubscriptions(rows: LinkedSubscription[]): AdminOrderSubscription[] {
  return rows
    .slice()
    .sort((a, b) => (iso(a.created_at) ?? "").localeCompare(iso(b.created_at) ?? "") || String(a.reference ?? "").localeCompare(String(b.reference ?? "")))
    .map((row) => ({
      id: row.id,
      reference: row.reference ?? null,
      status: row.status ?? null,
      product_title: row.product_snapshot?.product_title ?? null,
      variant_title: row.product_snapshot?.variant_title ?? null,
      frequency_interval: row.frequency_interval ?? null,
      frequency_value: row.frequency_value ?? null,
      next_renewal_at: iso(row.next_renewal_at),
      created_at: iso(row.created_at),
    }))
}
