import { SessionProvider } from "@/lib/context/session-context"
import { retrieveSession } from "@/lib/data/session"
import { SessionCartMismatchBanner } from "@/modules/layout/components/session-banners"
import Layout from "@/modules/layout/templates"

export default async function PageLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await retrieveSession()

  return (
    <SessionProvider session={session}>
      <Layout>
        <SessionCartMismatchBanner />
        {children}
      </Layout>
    </SessionProvider>
  )
}
