"use client"

import { retrieveSession, StorefrontSession } from "@/lib/data/session"
import type { PropsWithChildren } from "react"
import { createContext, useCallback, useContext, useState } from "react"

type SessionContextValue = StorefrontSession & {
  refreshSession: () => Promise<void>
}

const EMPTY_SESSION: StorefrontSession = {
  customer: null,
  cart: null,
}

const SessionContext = createContext<SessionContextValue>({
  ...EMPTY_SESSION,
  refreshSession: async () => {},
})

export function SessionProvider({
  session: serverSession,
  children,
}: PropsWithChildren<{ session: StorefrontSession }>) {
  // Tagged with the server session it replaced, so a newer server render wins.
  const [clientSession, setClientSession] = useState<{
    session: StorefrontSession
    replaces: StorefrontSession
  } | null>(null)

  const refreshSession = useCallback(async () => {
    const session = await retrieveSession().catch(() => null)
    if (session) {
      setClientSession({ session, replaces: serverSession })
    }
  }, [serverSession])

  const session =
    clientSession?.replaces === serverSession
      ? clientSession.session
      : serverSession

  return (
    <SessionContext.Provider value={{ ...session, refreshSession }}>
      {children}
    </SessionContext.Provider>
  )
}

export const useSession = () => useContext(SessionContext)
