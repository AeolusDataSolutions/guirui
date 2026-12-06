import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Container, Text } from "@medusajs/ui"

type Touch = {
  landing_path?: string
  referrer_host?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_content?: string
  utm_term?: string
  gclid?: string
  fbclid?: string
  ttclid?: string
  msclkid?: string
  ref?: string
  landed_at?: string
}

type Attribution = {
  first_touch?: Touch
  last_touch?: Touch
}

function TouchSummary({ label, touch }: { label: string; touch: Touch }) {
  const utm = [touch.utm_source, touch.utm_medium, touch.utm_campaign]
    .filter(Boolean)
    .join(" / ")
  const clickId = touch.gclid || touch.fbclid || touch.ttclid || touch.msclkid

  return (
    <div className="flex flex-col gap-y-1 border-t border-ui-border-base pt-2 first:border-t-0 first:pt-0">
      <Text size="xsmall" weight="plus" className="text-ui-fg-subtle">
        {label}
      </Text>
      {utm && (
        <Text size="small" leading="compact">
          Campaign: {utm}
        </Text>
      )}
      {touch.referrer_host && (
        <Text size="small" leading="compact">
          Referrer: {touch.referrer_host}
        </Text>
      )}
      {touch.ref && (
        <Text size="small" leading="compact">
          Ambassador ref: {touch.ref}
        </Text>
      )}
      {clickId && (
        <Text size="small" leading="compact">
          Click ID: {clickId}
        </Text>
      )}
      {touch.landing_path && (
        <Text size="small" leading="compact" className="break-all text-ui-fg-subtle">
          Landing: {touch.landing_path}
        </Text>
      )}
      {touch.landed_at && (
        <Text size="xsmall" className="text-ui-fg-muted">
          {touch.landed_at}
        </Text>
      )}
    </div>
  )
}

/** Shows first-touch and last-touch landing attribution recorded on the order. */
const OrderAttributionWidget = ({
  data: order,
}: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const attribution = order.metadata?.attribution as Attribution | undefined
  if (!attribution?.first_touch) {
    return null
  }

  return (
    <Container className="flex flex-col gap-y-2 px-6 py-4">
      <Text size="small" leading="compact" weight="plus">
        Acquisition
      </Text>
      <TouchSummary label="First touch" touch={attribution.first_touch} />
      {attribution.last_touch && (
        <TouchSummary label="Last touch" touch={attribution.last_touch} />
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side.after",
})

export default OrderAttributionWidget
