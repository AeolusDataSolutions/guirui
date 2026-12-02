"use client"

import { runStandingOrderAction } from "@/lib/data/standing-orders"
import Button from "@/modules/common/components/button"
import * as Dialog from "@radix-ui/react-dialog"
import { useTranslations } from "next-intl"
import { useState } from "react"
import type { Controls } from "../shared/controls"

/**
 * Cancels the standing order after a confirmation. Radix traps focus inside,
 * closes on Escape and returns focus to the button that opened it.
 */
export default function CancelDialog({
  orderId,
  controls,
}: {
  orderId: string
  controls: Controls
}) {
  const t = useTranslations("StandingOrder.account")
  const [open, setOpen] = useState(false)

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !controls.busy !== null && setOpen(next)}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="secondary" data-testid="standing-order-cancel">
          {t("cancel")}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[75] bg-black/50" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[100] max-h-[85vh] w-[90vw] max-w-[450px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-mist bg-paper p-6 focus:outline-none"
          data-testid="standing-order-cancel-dialog"
        >
          <Dialog.Title className="font-serif text-storefront-mobile-heading tracking-[-0.02em] text-ink">
            {t("cancelTitle")}
          </Dialog.Title>
          <Dialog.Description className="break-words py-3 text-ink-soft">
            {t("cancelBody")}
          </Dialog.Description>
          <div className="flex flex-wrap justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="secondary" disabled={controls.busy !== null}>
                {t("cancelKeep")}
              </Button>
            </Dialog.Close>
            <Button
              type="button"
              isLoading={controls.busy === "cancel"} disabled={controls.busy !== null}
              onClick={async () => {
                const ok = await controls.act(
                  "manage",
                  () => runStandingOrderAction(orderId, "cancel"),
                  t("done.canceled"),
                  "cancel"
                )
                if (ok) setOpen(false)
              }}
              data-testid="standing-order-cancel-confirm"
            >
              {t("cancelConfirm")}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
