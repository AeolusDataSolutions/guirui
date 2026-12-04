import { Text } from "@medusajs/ui"
import { splitLinks } from "../../../lib/ambassador-format"

/** Plain text, with http(s) URLs turned into safe links. Never renders HTML. */
export const SafeText = ({ text }: { text: string | null | undefined }) => {
  if (!text) {
    return <Text size="small" leading="compact" className="text-ui-fg-muted">-</Text>
  }
  return (
    <Text size="small" leading="compact" className="whitespace-pre-wrap">
      {splitLinks(text).map((part, index) =>
        part.type === "link" ? (
          <a
            key={index}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-ui-fg-interactive hover:underline"
          >
            {part.text}
          </a>
        ) : (
          <span key={index}>{part.text}</span>
        )
      )}
    </Text>
  )
}
