import { MedusaError } from "@medusajs/framework/utils"

/**
 * Validation helpers for the order help form that go beyond the zod schema:
 * photo decoding, filename sanitising and the item ownership check. Pure, so
 * the route and workflow can share them and unit tests can cover them.
 */

export const ORDER_HELP_MAX_PHOTO_BYTES = 4 * 1024 * 1024
export const ORDER_HELP_MAX_PHOTOS = 3
export const ORDER_HELP_MAX_ITEMS = 20
/** Help requests one order may receive in a rolling 24 hours, across both auth paths. */
export const ORDER_HELP_MAX_REQUESTS_PER_DAY = 3
export const ORDER_HELP_WINDOW_MS = 24 * 60 * 60 * 1000
export const ORDER_HELP_LIMIT_MESSAGE =
  "We already have your request for this order. Our team will reply by email."
export const ORDER_HELP_MAX_FILENAME_LENGTH = 120
export const ORDER_HELP_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
] as const

export type OrderHelpPhotoMimeType = (typeof ORDER_HELP_PHOTO_MIME_TYPES)[number]

export type OrderHelpPhotoInput = {
  filename: string
  mime_type: string
  content_base64: string
}

export type DecodedOrderHelpPhoto = {
  filename: string
  mimeType: OrderHelpPhotoMimeType
  data: Buffer
  size: number
}

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/
const EXTENSION_BY_MIME: Record<OrderHelpPhotoMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
}
const EXTENSION_ALIASES: Record<string, string> = {
  jpg: "jpg",
  jpeg: "jpg",
  png: "png",
  webp: "webp",
  heic: "heic",
}
const FALLBACK_STEM = "photo"

function invalidData(message: string): MedusaError {
  return new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

function isAllowedMimeType(value: string): value is OrderHelpPhotoMimeType {
  return (ORDER_HELP_PHOTO_MIME_TYPES as readonly string[]).includes(value)
}

/** Decoded size computed from the base64 text, so oversized input is refused before decoding. */
function decodedSizeOf(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0
  return (base64.length / 4) * 3 - padding
}

function sanitizeStem(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/-+\./g, ".")
    .replace(/^[.-]+|[.-]+$/g, "")
  return cleaned || FALLBACK_STEM
}

/**
 * Produces a storage-safe name limited to [a-z0-9._-] and 120 characters. The
 * extension is kept when it is an allowed image type, otherwise it comes from
 * the mime type, so the stored name never carries a traversal or executable hint.
 */
export function sanitizeFilename(name: string, mimeType: OrderHelpPhotoMimeType): string {
  const trimmed = name.trim()
  const match = trimmed.match(/\.([A-Za-z0-9]{1,8})$/)
  const knownExtension = match ? EXTENSION_ALIASES[match[1].toLowerCase()] : undefined
  const extension = knownExtension ?? EXTENSION_BY_MIME[mimeType]
  const rawStem = match && knownExtension ? trimmed.slice(0, -match[0].length) : trimmed

  const maxStemLength = ORDER_HELP_MAX_FILENAME_LENGTH - (extension.length + 1)
  const stem = sanitizeStem(rawStem).slice(0, maxStemLength).replace(/[.-]+$/, "") || FALLBACK_STEM
  return `${stem}.${extension}`
}

/**
 * Decodes one uploaded photo. Rejects data URLs and non-canonical base64, mime
 * types outside the allow-list and anything over the 4 MB decoded limit.
 */
export function decodePhoto(photo: OrderHelpPhotoInput): DecodedOrderHelpPhoto {
  if (!isAllowedMimeType(photo.mime_type)) {
    throw invalidData(`Photo mime type must be one of ${ORDER_HELP_PHOTO_MIME_TYPES.join(", ")}`)
  }
  const content = photo.content_base64
  if (content.length === 0) {
    throw invalidData("Photo is empty")
  }
  if (content.length % 4 !== 0 || !BASE64_PATTERN.test(content)) {
    throw invalidData("Photo content must be raw base64")
  }
  if (decodedSizeOf(content) > ORDER_HELP_MAX_PHOTO_BYTES) {
    throw invalidData("Photo exceeds the 4 MB limit")
  }

  const data = Buffer.from(content, "base64")
  if (data.toString("base64") !== content) {
    throw invalidData("Photo content must be raw base64")
  }
  if (data.length > ORDER_HELP_MAX_PHOTO_BYTES) {
    throw invalidData("Photo exceeds the 4 MB limit")
  }

  return {
    filename: sanitizeFilename(photo.filename, photo.mime_type),
    mimeType: photo.mime_type,
    data,
    size: data.length,
  }
}

/** True when the list is non-empty and every id is a line item of the order. */
export function itemIdsBelongToOrder(
  itemIds: string[],
  order: { items?: ({ id: string } | null | undefined)[] | null }
): boolean {
  if (itemIds.length === 0) {
    return false
  }
  const owned = new Set(
    (order.items ?? []).filter((item): item is { id: string } => item != null).map((item) => item.id)
  )
  return itemIds.every((id) => owned.has(id))
}

export type OrderHelpRequestRow = {
  id: string
  order_id: string
  email: string
  reason: "damaged" | "wrong_item" | "lost" | "other"
  /** json columns: typed loosely by the model, always arrays of strings in practice */
  item_ids: unknown
  note: string
  photo_file_ids: unknown
  created_at: Date | string
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : []
}

export type AdminHelpRequest = {
  id: string
  order_id: string
  email: string
  reason: OrderHelpRequestRow["reason"]
  item_ids: string[]
  note: string
  photos: { id: string; url: string | null }[]
  created_at: string
}

/**
 * Counts rows created inside the rolling window ending at `now`. A row exactly
 * one window old still counts. Rows with an unreadable timestamp are ignored.
 */
export function countRecentHelpRequests(
  rows: { created_at: Date | string }[],
  now: Date
): number {
  const since = now.getTime() - ORDER_HELP_WINDOW_MS
  return rows.filter((row) => {
    const created = row.created_at instanceof Date ? row.created_at : new Date(row.created_at)
    const time = created.getTime()
    return !Number.isNaN(time) && time >= since
  }).length
}

/** True once an order has reached the per-day help request cap. */
export function isOrderHelpLimitReached(recentCount: number): boolean {
  return recentCount >= ORDER_HELP_MAX_REQUESTS_PER_DAY
}

/** Admin shape of a help request. Photo urls come from the file module at read time. */
export function toAdminHelpRequest(
  row: OrderHelpRequestRow,
  resolved: { id: string; url: string | null }[]
): AdminHelpRequest {
  const urlById = new Map(resolved.map((file) => [file.id, file.url] as const))
  const createdAt = row.created_at instanceof Date ? row.created_at : new Date(row.created_at)
  const photoIds = toStringArray(row.photo_file_ids)
  return {
    id: row.id,
    order_id: row.order_id,
    email: row.email,
    reason: row.reason,
    item_ids: toStringArray(row.item_ids),
    note: row.note,
    photos: photoIds.map((id) => ({ id, url: urlById.get(id) ?? null })),
    created_at: createdAt.toISOString(),
  }
}
