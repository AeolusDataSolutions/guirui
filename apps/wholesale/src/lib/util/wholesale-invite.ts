export type InviteLookup =
  | { status: "valid"; email: string }
  | { status: "expired" }
  | { status: "invalid" }

export type InviteState =
  | { status: "none" }
  | { status: "invited"; email: string }
  | { status: "expired" }
  | { status: "invalid" }
  | { status: "otherEmail" }

/**
 * What an invitation means for this visitor. `accountEmail` is the signed-in
 * or submitted email; without one the invited email is used as is.
 */
export function resolveInviteState(
  lookup: InviteLookup | null,
  accountEmail?: string | null
): InviteState {
  if (!lookup) return { status: "none" }
  if (lookup.status !== "valid") return { status: lookup.status }

  const email = accountEmail?.trim().toLowerCase()
  if (email && email !== lookup.email.trim().toLowerCase()) {
    return { status: "otherEmail" }
  }
  return { status: "invited", email: lookup.email }
}
