import { Dialog, Transition } from "@headlessui/react"
import { clx } from "@medusajs/ui"
import React, { Fragment } from "react"

import { ModalProvider, useModal } from "@/lib/context/modal-context"
import X from "@/modules/common/icons/x"

type ModalProps = {
  isOpen: boolean
  close: () => void
  size?: "small" | "medium" | "large"
  search?: boolean
  children: React.ReactNode
  "data-testid"?: string
}

const Modal = ({
  isOpen,
  close,
  size = "medium",
  search = false,
  children,
  "data-testid": dataTestId,
}: ModalProps) => {
  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[75]" onClose={close}>
        <Transition.Child
          as={Fragment}
          enter="motion-safe:transition-opacity motion-safe:duration-150"
          enterFrom="motion-safe:opacity-0"
          enterTo="opacity-100"
          leave="motion-safe:transition-opacity motion-safe:duration-150"
          leaveFrom="opacity-100"
          leaveTo="motion-safe:opacity-0"
        >
          <div aria-hidden="true" className="fixed inset-0 bg-ink/50" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-hidden">
          <div
            className={clx(
              "flex h-full max-h-[100dvh] justify-center p-2 xsmall:p-4 text-center",
              {
                "items-center": !search,
                "items-start": search,
              }
            )}
          >
            <Transition.Child
              as={Fragment}
              enter="motion-safe:transition-opacity motion-safe:duration-150"
              enterFrom="motion-safe:opacity-0"
              enterTo="opacity-100"
              leave="motion-safe:transition-opacity motion-safe:duration-150"
              leaveFrom="opacity-100"
              leaveTo="motion-safe:opacity-0"
            >
              <Dialog.Panel
                data-testid={dataTestId}
                className={clx(
                  "flex h-fit max-h-full w-full flex-col justify-start overflow-y-auto overscroll-contain p-4 xsmall:p-5 text-left",
                  {
                    "max-w-md": size === "small",
                    "max-w-xl": size === "medium",
                    "max-w-3xl": size === "large",
                    "bg-transparent": search,
                    "border border-mist bg-paper": !search,
                  }
                )}
              >
                <ModalProvider close={close}>{children}</ModalProvider>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}

const Title: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { close } = useModal()

  return (
    <div className="flex shrink-0 items-center justify-between gap-4 pb-3">
      <Dialog.Title className="editorial-heading text-storefront-mobile-heading">
        {children}
      </Dialog.Title>
      <button
        type="button"
        aria-label="Close dialog"
        className="nav-icon"
        onClick={close}
        data-testid="close-modal-button"
      >
        <X size={20} />
      </button>
    </div>
  )
}

const Description: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <Dialog.Description className="flex text-small-regular text-ui-fg-base items-center justify-center pt-2 pb-4 h-full">
      {children}
    </Dialog.Description>
  )
}

const Body: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain px-1 py-1">
      {children}
    </div>
  )
}

const Footer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="mt-3 flex shrink-0 items-center justify-end gap-x-3 border-t border-mist pt-3">
      {children}
    </div>
  )
}

Modal.Title = Title
Modal.Description = Description
Modal.Body = Body
Modal.Footer = Footer

export default Modal
