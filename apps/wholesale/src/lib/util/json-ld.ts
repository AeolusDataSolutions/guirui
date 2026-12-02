/** Serializes JSON-LD for a `<script>` tag without allowing `</script>` breakouts. */
export const toJsonLd = (data: unknown): string =>
  JSON.stringify(data).replace(/</g, "\\u003c")
