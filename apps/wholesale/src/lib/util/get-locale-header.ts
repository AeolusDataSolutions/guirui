import { getLocale } from "@/lib/data/locale-actions"
import { withLocaleHeader } from "./locale-header"

export async function getLocaleHeader() {
  return withLocaleHeader(undefined, await getLocale())
}
