import { MedusaError } from "@medusajs/framework/utils"

/**
 * Validation helpers for the resale certificate uploaded with a wholesale
 * application. Pure, so the route, workflow and unit tests share them.
 * Mirrors decodePhoto in order-help-input.ts.
 */

export const RESALE_CERTIFICATE_MAX_BYTES = 4 * 1024 * 1024
export const RESALE_CERTIFICATE_MAX_FILENAME_LENGTH = 120
export const RESALE_CERTIFICATE_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const

export type ResaleCertificateMimeType =
  (typeof RESALE_CERTIFICATE_MIME_TYPES)[number]

export type ResaleCertificateInput = {
  filename: string
  mime_type: string
  content_base64: string
}

export type DecodedResaleCertificate = {
  filename: string
  mimeType: ResaleCertificateMimeType
  data: Buffer
  size: number
}

const EXTENSION_BY_MIME: Record<ResaleCertificateMimeType, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
}
const EXTENSION_ALIASES: Record<string, string> = {
  pdf: "pdf",
  jpg: "jpg",
  jpeg: "jpg",
  png: "png",
}
const FALLBACK_STEM = "resale-certificate"

function invalidData(message: string): MedusaError {
  return new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

function isAllowedMimeType(value: string): value is ResaleCertificateMimeType {
  return (RESALE_CERTIFICATE_MIME_TYPES as readonly string[]).includes(value)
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
 * extension must agree with the mime type, otherwise the name is kept as a
 * stem and the extension comes from the mime type. Slashes and dot runs never
 * survive, so the stored name carries no traversal or executable hint.
 */
export function sanitizeCertificateFilename(
  name: string,
  mimeType: ResaleCertificateMimeType,
): string {
  const trimmed = name.trim()
  const extension = EXTENSION_BY_MIME[mimeType]
  const match = trimmed.match(/\.([A-Za-z0-9]{1,8})$/)
  const sameType = match && EXTENSION_ALIASES[match[1].toLowerCase()] === extension
  const rawStem = sameType ? trimmed.slice(0, -match![0].length) : trimmed

  const maxStemLength =
    RESALE_CERTIFICATE_MAX_FILENAME_LENGTH - (extension.length + 1)
  const stem =
    sanitizeStem(rawStem).slice(0, maxStemLength).replace(/[.-]+$/, "") ||
    FALLBACK_STEM
  return `${stem}.${extension}`
}

/**
 * Decodes the uploaded certificate. Rejects data URLs and non-canonical
 * base64, mime types outside pdf, jpeg and png, and anything over 4 MB decoded.
 */
export function decodeResaleCertificate(
  input: ResaleCertificateInput,
): DecodedResaleCertificate {
  if (!isAllowedMimeType(input.mime_type)) {
    throw invalidData(
      `Resale certificate type must be one of ${RESALE_CERTIFICATE_MIME_TYPES.join(", ")}`,
    )
  }
  const content = input.content_base64
  if (content.length === 0) {
    throw invalidData("Resale certificate is empty")
  }
  if (content.length % 4 !== 0) {
    throw invalidData("Resale certificate content must be raw base64")
  }
  if (decodedSizeOf(content) > RESALE_CERTIFICATE_MAX_BYTES) {
    throw invalidData("Resale certificate exceeds the 4 MB limit")
  }

  // No character-class regex here: V8 overflows its stack matching one against
  // a multi-megabyte string. Decoding drops every character outside the base64
  // alphabet, so a data URL, whitespace or stray padding fails the round trip.
  const data = Buffer.from(content, "base64")
  if (data.toString("base64") !== content) {
    throw invalidData("Resale certificate content must be raw base64")
  }
  if (data.length > RESALE_CERTIFICATE_MAX_BYTES) {
    throw invalidData("Resale certificate exceeds the 4 MB limit")
  }

  return {
    filename: sanitizeCertificateFilename(input.filename, input.mime_type),
    mimeType: input.mime_type,
    data,
    size: data.length,
  }
}

const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
}

/**
 * Content type from the extension of the stored file url. Certificates are
 * saved with a sanitised name that always carries a pdf, jpg or png extension.
 */
export function resaleCertificateContentType(
  fileUrl: string | null | undefined,
): string {
  if (!fileUrl) {
    return "application/octet-stream"
  }
  let pathname: string
  try {
    pathname = new URL(fileUrl).pathname
  } catch {
    pathname = fileUrl.split("?")[0]
  }
  const match = pathname.match(/\.([A-Za-z0-9]{1,8})$/)
  const extension = match ? match[1].toLowerCase() : ""
  return CONTENT_TYPE_BY_EXTENSION[extension] ?? "application/octet-stream"
}
