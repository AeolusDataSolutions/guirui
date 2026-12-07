import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  /\borganic\b/i,
  /stone[-\s]?ground/i,
  /stone[-\s]?milled/i,
  /lab[-\s]?tested/i,
  /pesticide[-\s]?free/i,
  /\buji\b/i,
  /\bjapanese\b/i,
  /free shipping on (the |your )?sample/i,
  /\bpassion\b/i,
  /\bpremium experience\b/i,
  /\bartisanal journey\b/i,
  /\bexcited\b/i,
  /\bmade a decision\b/i,
  /\bapplication received\b/i,
  /\bapplication under review\b/i,
]

function collectStrings(value: unknown): string[] {
  if (typeof value === "string") return [value]
  if (Array.isArray(value)) return value.flatMap(collectStrings)
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(collectStrings)
  }
  return []
}

test("Application, ApplicationStatus, and Price copy are warm and pass brand-claims guard", () => {
  const messages = JSON.parse(
    readFileSync(
      new URL("../../../../messages/en-US.json", import.meta.url),
      "utf8"
    )
  ) as {
    Application: Record<string, unknown>
    ApplicationStatus: Record<string, unknown>
    Price: Record<string, unknown>
  }

  const requiredApplicationKeys = [
    "description",
    "receivedTitle",
    "receivedTitleNamed",
    "reviewTimeline",
    "receivedWhatNext",
    "receivedWhileWaiting",
    "receivedSignOff",
  ]
  for (const key of requiredApplicationKeys) {
    assert.equal(
      typeof messages.Application[key],
      "string",
      `Expected Application.${key} to be a string`
    )
    assert.ok(
      String(messages.Application[key]).trim().length > 0,
      `Expected Application.${key} to be non-empty`
    )
  }

  assert.equal(typeof messages.ApplicationStatus.writeToUs, "string")
  assert.equal(typeof messages.ApplicationStatus.browseGuides, "string")
  for (const status of ["pending", "approved", "rejected", "suspended"]) {
    const entry = messages.ApplicationStatus[status] as
      | { title?: unknown; description?: unknown }
      | undefined
    assert.ok(entry && typeof entry.title === "string" && entry.title.trim())
    assert.ok(
      entry && typeof entry.description === "string" && entry.description.trim()
    )
  }

  assert.ok(
    typeof messages.Price.under_review === "string" &&
      messages.Price.under_review.trim().length > 0
  )
  assert.ok(
    typeof messages.Price.inactive === "string" &&
      messages.Price.inactive.trim().length > 0
  )

  const strings = [
    ...collectStrings(messages.Application),
    ...collectStrings(messages.ApplicationStatus),
    ...collectStrings(messages.Price),
  ]

  for (const text of strings) {
    for (const pattern of FORBIDDEN_PATTERNS) {
      assert.equal(
        pattern.test(text),
        false,
        `Forbidden or cold pattern matched ${pattern} in: ${text}`
      )
    }
  }
})
