"use client"

import { resetOnboardingState } from "@lib/data/onboarding"
import { Button, Container, Text } from "@modules/common/components/ui"

const OnboardingCta = ({ orderId }: { orderId: string }) => {
  return (
    <Container className="max-w-4xl h-full bg-paper-light border border-mist w-full p-6">
      <div className="flex flex-col gap-y-4 center md:items-center">
        <Text className="editorial-heading text-xl text-ink">
          Your test order was successfully created! 🎉
        </Text>
        <Text className="font-sans text-sm text-ink-soft">
          You can now complete setting up your store in the admin.
        </Text>
        <Button
          className="btn-matcha w-fit h-auto"
          size="large"
          onClick={() => resetOnboardingState(orderId)}
        >
          Complete setup in admin
        </Button>
      </div>
    </Container>
  )
}

export default OnboardingCta
