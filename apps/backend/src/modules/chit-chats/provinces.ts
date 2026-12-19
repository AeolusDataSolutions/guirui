const CANADA: Record<string, string> = {
  alberta: "AB",
  "british columbia": "BC",
  manitoba: "MB",
  "new brunswick": "NB",
  "newfoundland and labrador": "NL",
  "newfoundland": "NL",
  "northwest territories": "NT",
  "nova scotia": "NS",
  nunavut: "NU",
  ontario: "ON",
  "prince edward island": "PE",
  quebec: "QC",
  "québec": "QC",
  saskatchewan: "SK",
  yukon: "YT",
}

const US: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", "district of columbia": "DC",
  florida: "FL", georgia: "GA", hawaii: "HI", idaho: "ID", illinois: "IL",
  indiana: "IN", iowa: "IA", kansas: "KS", kentucky: "KY", louisiana: "LA",
  maine: "ME", maryland: "MD", massachusetts: "MA", michigan: "MI", minnesota: "MN",
  mississippi: "MS", missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV",
  "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
  "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK",
  oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI",
  wyoming: "WY",
}

const NAMES: Record<string, Record<string, string>> = { CA: CANADA, US }

/**
 * A province or state code for Chit Chats from "BC", "CA-BC", "US-WA" or a full
 * name. Null when it cannot be told.
 */
export function normalizeProvince(country: string, raw: string): string | null {
  const upperCountry = country.toUpperCase()
  const table = NAMES[upperCountry]
  if (!table) {
    return null
  }
  const trimmed = raw.trim()
  const withoutPrefix = trimmed.replace(/^[a-z]{2}-/i, "")
  const code = withoutPrefix.toUpperCase()
  const codes = new Set(Object.values(table))
  if (codes.has(code)) {
    return code
  }
  return table[trimmed.toLowerCase().replace(/\s+/g, " ")] ?? null
}
