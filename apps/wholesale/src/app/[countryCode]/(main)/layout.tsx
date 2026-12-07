import { SessionProvider } from "@/lib/context/session-context"
import { retrieveSession } from "@/lib/data/session"
import { SessionCartMismatchBanner } from "@/modules/layout/components/session-banners"
import Layout from "@/modules/layout/templates"

export default async function PageLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params?: Promise<{ countryCode: string }>
}) {
  const resolvedParams = params ? await params : undefined
  const session = await retrieveSession()

  return (
    <SessionProvider session={session}>
      <Layout countryCode={resolvedParams?.countryCode}>
        <SessionCartMismatchBanner />
        {children}
      </Layout>
    </SessionProvider>
  )
}
