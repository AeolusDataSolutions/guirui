import { after, NextResponse } from "next/server"
import { SeverityNumber } from "@opentelemetry/api-logs"
import {
  loggerProvider,
  posthogOrderHelpLogger,
} from "../../../../instrumentation"
import { getAuthHeaders } from "@lib/data/cookies"
import {
  HELP_PHOTO_TYPES,
  MAX_HELP_PHOTO_NAME_LENGTH,
  MAX_HELP_PHOTO_BYTES,
  MAX_HELP_PHOTOS,
  validateHelpForm,
  type HelpPhotoMeta,
} from "@modules/order/components/report-problem/help-rules"

/**
 * Photo uploads for "Report a problem". A route handler rather than a server
 * action so the body size limit applies to this path only. Photos are
 * forwarded to the backend as base64 JSON.
 */

export const dynamic = "force-dynamic"

/** Three photos at 4 MB each, base64 encoded, plus the form fields. */
const MAX_BODY_BYTES = 18 * 1024 * 1024

type Failure = { ok: false; message: string }

const fail = (status: number, message: string) =>
  NextResponse.json<Failure>({ ok: false, message }, { status })

const backendUrl = () =>
  process.env.MEDUSA_INTERNAL_BACKEND_URL ||
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
  "http://localhost:9000"

const readPhotos = (formData: FormData): File[] =>
  formData
    .getAll("photos")
    .filter((value): value is File => value instanceof File && value.size > 0)

export async function POST(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? "0")
  if (declared > MAX_BODY_BYTES) {
    return fail(413, "Those photos are too large. Please send up to 3 photos, 4 MB each.")
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return fail(400, "We could not read your report. Please try again.")
  }

  const token = String(formData.get("token") ?? "").trim()
  const orderId = String(formData.get("order_id") ?? "").trim()

  if (!token && !orderId) {
    return fail(400, "We could not find this order. Please open it again and retry.")
  }

  const itemIds = formData.getAll("item_id").map((value) => String(value))
  const note = String(formData.get("note") ?? "").trim()
  const reason = String(formData.get("reason") ?? "")
  const files = readPhotos(formData)

  const photoMeta: HelpPhotoMeta[] = files.map((file) => ({
    name: file.name,
    type: file.type,
    size: file.size,
  }))

  const problem = validateHelpForm({ reason, itemIds, note, photos: photoMeta })
  if (problem) {
    return fail(400, problem)
  }

  if (files.length > MAX_HELP_PHOTOS) {
    return fail(400, `Please add up to ${MAX_HELP_PHOTOS} photos.`)
  }

  const oversized = files.find((file) => file.size > MAX_HELP_PHOTO_BYTES)
  if (oversized) {
    return fail(400, `${oversized.name || "A photo"} is larger than 4 MB.`)
  }

  const photos = await Promise.all(
    files.map(async (file) => ({
      filename: file.name.slice(0, MAX_HELP_PHOTO_NAME_LENGTH),
      mime_type: file.type as (typeof HELP_PHOTO_TYPES)[number],
      content_base64: Buffer.from(await file.arrayBuffer()).toString("base64"),
    }))
  )

  const body = token
    ? { token, reason, item_ids: itemIds, note, photos }
    : { order_id: orderId, reason, item_ids: itemIds, note, photos }

  const auth = token ? {} : await getAuthHeaders()

  let upstream: Response
  try {
    upstream = await fetch(`${backendUrl()}/store/order-help`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? "",
        ...auth,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    })
  } catch (error) {
    console.error("order-help upstream unreachable", error instanceof Error ? error.name : "unknown")
    posthogOrderHelpLogger?.emit({
      body: "order-help submission completed",
      severityNumber: SeverityNumber.ERROR,
      attributes: {
        outcome: "upstream_unreachable",
        photo_count: files.length,
      },
    })
    after(() => loggerProvider?.forceFlush().catch(() => {}))
    return fail(503, "We could not send your report just now. Please try again in a moment.")
  }

  const data = (await upstream.json().catch(() => null)) as
    | { reference?: string; message?: string }
    | null

  if (!upstream.ok) {
    const status = upstream.status
    const backendMessage = typeof data?.message === "string" ? data.message : null

    if (status === 429) {
      return fail(429, backendMessage ?? "We already have your request for this order.")
    }
    if (status >= 400 && status < 500 && backendMessage) {
      return fail(status, backendMessage)
    }

    console.error("order-help upstream failed", status)
    posthogOrderHelpLogger?.emit({
      body: "order-help submission completed",
      severityNumber: SeverityNumber.ERROR,
      attributes: {
        outcome: "upstream_failed",
        upstream_status: status,
        photo_count: files.length,
      },
    })
    after(() => loggerProvider?.forceFlush().catch(() => {}))
    return fail(502, "We could not send your report just now. Please try again in a moment.")
  }

  posthogOrderHelpLogger?.emit({
    body: "order-help submission completed",
    severityNumber: SeverityNumber.INFO,
    attributes: {
      outcome: "accepted",
      photo_count: files.length,
    },
  })
  after(() => loggerProvider?.forceFlush().catch(() => {}))

  return NextResponse.json({ ok: true, reference: data?.reference ?? null })
}
