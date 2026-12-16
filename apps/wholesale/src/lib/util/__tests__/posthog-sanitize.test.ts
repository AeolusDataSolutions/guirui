import assert from "node:assert/strict"
import { it } from "node:test"

import { sanitizePostHogEvent } from "../../analytics/posthog.ts"

it("keeps invitation tokens out of every URL PostHog records", () => {
  const url =
    "https://wholesale.example.com/us/apply?invite=secret&utm_source=email"
  const clean = "https://wholesale.example.com/us/apply?utm_source=email"

  const event = sanitizePostHogEvent({
    properties: { $current_url: url, $session_entry_url: url },
    $set_once: { $initial_current_url: url },
  })

  assert.deepEqual(event.properties, {
    $current_url: clean,
    $session_entry_url: clean,
  })
  assert.deepEqual(event.$set_once, { $initial_current_url: clean })
})
