export function withLocaleHeader(
  headers: Record<string, string> | undefined,
  locale: string | null
): Record<string, string> {
  const currentHeaders = headers ?? {}

  if (
    !locale ||
    Object.keys(currentHeaders).some(
      (name) => name.toLowerCase() === "x-medusa-locale"
    )
  ) {
    return currentHeaders
  }

  return { ...currentHeaders, "x-medusa-locale": locale }
}
