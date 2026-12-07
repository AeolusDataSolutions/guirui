"use client"

import { isExternalHref } from "@lib/wholesale-url"
import Link from "next/link"
import { useParams } from "next/navigation"
import React from "react"

/**
 * Use this component to create a Next.js `<Link />` that persists the current country code in the url,
 * without having to explicitly pass it as a prop. Links to another site (wholesale) are left as they are.
 */
const LocalizedClientLink = ({
  children,
  href,
  ...props
}: {
  children?: React.ReactNode
  href: string
  className?: string
  onClick?: () => void
  passHref?: true
  [x: string]: unknown
}) => {
  const { countryCode } = useParams()

  if (isExternalHref(href)) {
    return (
      <a href={href} {...props}>
        {children}
      </a>
    )
  }

  const localizedHref =
    href === "/" || href === ""
      ? `/${countryCode}`
      : href.startsWith("/#")
        ? `/${countryCode}${href.slice(1)}`
        : `/${countryCode}${href.startsWith("/") ? href : `/${href}`}`

  return (
    <Link href={localizedHref} {...props}>
      {children}
    </Link>
  )
}

export default LocalizedClientLink
