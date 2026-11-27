import { SessionProvider } from "@/lib/context/session-context"
import { retrieveSession } from "@/lib/data/session"
import { SessionCartMismatchBanner } from "@/modules/layout/components/session-banners"
import Footer from "@/modules/layout/templates/footer"
import { NavigationHeader } from "@/modules/layout/templates/nav"

export default async function PageLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await retrieveSession()

  return (
    <SessionProvider session={session}>
      <NavigationHeader />
      <SessionCartMismatchBanner />
      {children}
      <Footer />
    </SessionProvider>
  )
}
