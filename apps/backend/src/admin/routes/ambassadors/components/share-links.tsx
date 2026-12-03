import { Button, Text, toast } from "@medusajs/ui"
import { buildShareLinks } from "../../../lib/ambassador-format"

export const ShareLinks = ({ code }: { code: string }) => {
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      toast.success("Link copied")
    } catch {
      toast.error("Could not copy. Select the link and copy it by hand.")
    }
  }

  return (
    <div className="flex flex-col gap-y-2">
      <Text size="small" leading="compact" weight="plus">
        Share links
      </Text>
      {buildShareLinks(code).map(({ country, url }) => (
        <div key={country} className="flex items-center justify-between gap-x-3">
          <Text size="small" leading="compact" className="break-all text-ui-fg-subtle">
            {url}
          </Text>
          <Button size="small" variant="secondary" onClick={() => copy(url)}>
            Copy {country}
          </Button>
        </div>
      ))}
    </div>
  )
}
