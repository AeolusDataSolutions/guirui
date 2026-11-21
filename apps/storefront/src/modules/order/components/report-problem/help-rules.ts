/**
 * Rules for "Report a problem". Pure and client-safe: the form checks them
 * before submit and the server action checks them again before it calls the
 * backend. Keep these in step with POST /store/order-help.
 */

export const HELP_REASONS = ["damaged", "wrong_item", "lost", "other"] as const

export type HelpReason = (typeof HELP_REASONS)[number]

export const HELP_REASON_LABELS: Record<HelpReason, string> = {
  damaged: "Arrived damaged or leaking",
  wrong_item: "Wrong item sent",
  lost: "Parcel lost in transit",
  other: "Something else",
}

export const MAX_HELP_ITEMS = 20
export const MAX_HELP_NOTE_LENGTH = 2000
export const MAX_HELP_PHOTOS = 3
export const MAX_HELP_PHOTO_BYTES = 4 * 1024 * 1024
export const MAX_HELP_PHOTO_NAME_LENGTH = 120

export const HELP_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
] as const

export type HelpPhotoMeta = { name: string; type: string; size: number }

export const isHelpReason = (value: string): value is HelpReason =>
  (HELP_REASONS as readonly string[]).includes(value)

/** Returns a customer-facing message, or null when the photo list is valid. */
export function validateHelpPhotos(photos: HelpPhotoMeta[]): string | null {
  if (photos.length > MAX_HELP_PHOTOS) {
    return `Please add up to ${MAX_HELP_PHOTOS} photos.`
  }

  for (const photo of photos) {
    if (!(HELP_PHOTO_TYPES as readonly string[]).includes(photo.type)) {
      return `${photo.name || "A photo"} is not a JPG, PNG, WebP or HEIC image.`
    }

    if (photo.size > MAX_HELP_PHOTO_BYTES) {
      return `${
        photo.name || "A photo"
      } is larger than 4 MB. Please choose a smaller image.`
    }
  }

  return null
}

export type HelpFormInput = {
  reason: string
  itemIds: string[]
  note: string
  photos: HelpPhotoMeta[]
}

/** Returns the first customer-facing problem with the form, or null. */
export function validateHelpForm(input: HelpFormInput): string | null {
  if (!isHelpReason(input.reason)) {
    return "Choose what went wrong."
  }

  if (input.itemIds.length === 0) {
    return "Choose at least one item."
  }

  if (input.itemIds.length > MAX_HELP_ITEMS) {
    return "Choose fewer items and send the rest in a second report."
  }

  const note = input.note.trim()

  if (!note) {
    return "Tell us what happened so we can put it right."
  }

  if (note.length > MAX_HELP_NOTE_LENGTH) {
    return `Keep your note under ${MAX_HELP_NOTE_LENGTH} characters.`
  }

  return validateHelpPhotos(input.photos)
}
