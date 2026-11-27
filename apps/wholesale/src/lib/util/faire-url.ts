export function getFaireUrl(): string | undefined {
  const value = process.env.NEXT_PUBLIC_FAIRE_DIRECT_URL
  if (!value || !/^https:\/\/[^/]/i.test(value.trim())) return

  try {
    const url = new URL(value)
    if (url.protocol === "https:" && !url.username && !url.password) {
      return url.href
    }
  } catch {
    return
  }
}
