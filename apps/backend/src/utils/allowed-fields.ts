/**
 * Builds the `allowed` list of a store query config, so a route returns only the
 * fields it supports. A request may select exactly these paths: the defaults,
 * "id" and the extras that clients ask for. Listing a relation does not include
 * anything nested under it. The `order` parameter is checked against it too.
 */
export const allowedFields = (
  defaults: readonly string[],
  extras: readonly string[] = [],
): string[] => [
  ...new Set([
    "id",
    ...defaults.map((field) => field.replace(/^\*|\.\*$/g, "")),
    ...extras,
  ]),
]
