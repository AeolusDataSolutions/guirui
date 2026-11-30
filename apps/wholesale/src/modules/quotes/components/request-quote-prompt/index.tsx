"use client"

import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { XCircle } from "@medusajs/icons"
import * as Dialog from "@radix-ui/react-dialog"
import { useTranslations } from "next-intl"

export function RequestQuotePrompt({
  children,
}: {
  children: React.ReactNode
}) {
  const t = useTranslations("QuotePrompt")

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[75] bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[100] w-[90vw] max-w-[450px] -translate-x-1/2 -translate-y-1/2 bg-paper p-6">
          <Dialog.Title className="flex justify-between font-medium text-ui-fg-base">
            {t("title")}
            <Dialog.Close aria-label={t("close")}>
              <XCircle />
            </Dialog.Close>
          </Dialog.Title>
          <Dialog.Description>{t("followUp")}</Dialog.Description>
          <ol className="my-5 ml-8 list-decimal">
            <li>
              {t.rich("account", {
                login: (text) => (
                  <Dialog.Close asChild>
                    <LocalizedClientLink
                      className="underline underline-offset-4 hover:text-matcha"
                      href="/account"
                    >
                      {text}
                    </LocalizedClientLink>
                  </Dialog.Close>
                ),
                register: (text) => (
                  <Dialog.Close asChild>
                    <LocalizedClientLink
                      className="underline underline-offset-4 hover:text-matcha"
                      href="/apply"
                    >
                      {text}
                    </LocalizedClientLink>
                  </Dialog.Close>
                ),
              })}
            </li>
            <li>{t("addProducts")}</li>
            <li>{t("requestQuote")}</li>
          </ol>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
