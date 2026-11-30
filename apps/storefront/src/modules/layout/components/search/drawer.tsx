"use client"

import { Dialog, Transition } from "@headlessui/react"
import { XMark } from "@medusajs/icons"
import React, { Fragment } from "react"

type SearchDrawerProps = {
  isOpen: boolean
  close: () => void
  children: React.ReactNode
}

const SearchDrawer = ({ isOpen, close, children }: SearchDrawerProps) => {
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
          <div className="fixed inset-0 bg-ink/35 backdrop-blur-[2px]" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-hidden">
          <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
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
                className="pointer-events-auto w-screen max-w-md"
                data-testid="search-drawer"
              >
                <div className="flex h-full flex-col border-l border-mist bg-paper">
                  <div className="flex items-center justify-between border-b border-mist px-5 py-4">
                    <Dialog.Title className="font-serif text-xl font-normal text-ink">
                      Search
                    </Dialog.Title>
                    <button
                      type="button"
                      onClick={close}
                      aria-label="Close search"
                      className="nav-icon"
                      data-testid="close-search-drawer"
                    >
                      <XMark />
                    </button>
                  </div>
                  {children}
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}

export default SearchDrawer
