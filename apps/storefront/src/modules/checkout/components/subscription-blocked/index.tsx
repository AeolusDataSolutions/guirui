import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heading, Text } from "@modules/common/components/ui"

/** Replaces the checkout form when a subscription cart cannot be checked out. */
export default function SubscriptionBlocked({ message }: { message: string }) {
  return (
    <div
      className="flex flex-col gap-y-4 bg-ui-bg-base"
      data-testid="subscription-blocked"
    >
      <Heading level="h2" className="text-3xl-regular">
        This subscription cannot be checked out yet
      </Heading>
      <Text className="txt-medium text-ui-fg-subtle" role="alert">
        {message}
      </Text>
      <LocalizedClientLink href="/cart" className="btn-outline w-fit">
        Back to cart
      </LocalizedClientLink>
    </div>
  )
}
