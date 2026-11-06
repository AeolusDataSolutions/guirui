const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
}

const FALLBACK_CONTENT_TYPE = "application/octet-stream"

/** Staff-only route that streams one photo of one help request. */
export function photoUrlFor(helpRequestId: string, fileId: string): string {
  return `/admin/order-help/${encodeURIComponent(helpRequestId)}/photos/${encodeURIComponent(fileId)}`
}

/** True only when the file id is one of the photos stored on this help request. */
export function hasPhotoFile(photoFileIds: unknown, fileId: string): boolean {
  return Array.isArray(photoFileIds) && photoFileIds.some((id) => id === fileId)
}

/**
 * Content type from the extension of the stored file url. Photos are saved
 * with a sanitised name that always carries one of the allowed extensions.
 */
export function photoContentType(fileUrl: string | null | undefined): string {
  if (!fileUrl) {
    return FALLBACK_CONTENT_TYPE
  }
  let pathname: string
  try {
    pathname = new URL(fileUrl).pathname
  } catch {
    pathname = fileUrl.split("?")[0]
  }
  const match = pathname.match(/\.([A-Za-z0-9]{1,8})$/)
  const extension = match ? match[1].toLowerCase() : ""
  return CONTENT_TYPE_BY_EXTENSION[extension] ?? FALLBACK_CONTENT_TYPE
}
