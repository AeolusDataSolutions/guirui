import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { captureServerEvent, isServerPostHogEnabled } from "../utils/posthog"
import {
  AMBASSADOR_APPLICATION_SUBMITTED,
  PARTNERSHIP_INQUIRY_SUBMITTED,
} from "../utils/staff-notices"
import { WholesaleEvents } from "../utils/wholesale"

const conversions = {
  [WholesaleEvents.ApplicationSubmitted]: "wholesale_application_submitted",
  [AMBASSADOR_APPLICATION_SUBMITTED]: "ambassador_application_submitted",
  [PARTNERSHIP_INQUIRY_SUBMITTED]: "partnership_inquiry_submitted",
} as const

export default async function analyticsApplications({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  if (!isServerPostHogEnabled()) return
  const conversion = conversions[event.name as keyof typeof conversions]
  if (!conversion || !event.data.id) return
  await captureServerEvent(
    { event: conversion, recordId: event.data.id },
    container.resolve(ContainerRegistrationKeys.LOGGER)
  )
}

export const config: SubscriberConfig = {
  event: Object.keys(conversions),
  context: { subscriberId: "guirui.analytics.application-conversions" },
}
