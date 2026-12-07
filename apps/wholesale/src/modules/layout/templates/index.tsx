import React from "react"

import Footer from "@/modules/layout/templates/footer"
import { NavigationHeader } from "@/modules/layout/templates/nav"

const Layout: React.FC<{
  children: React.ReactNode
  countryCode?: string
}> = ({ children, countryCode }) => {
  return (
    <>
      <NavigationHeader />
      <main id="main-content" tabIndex={-1} className="relative scroll-mt-16">
        {children}
      </main>
      <Footer countryCode={countryCode} />
    </>
  )
}

export default Layout
