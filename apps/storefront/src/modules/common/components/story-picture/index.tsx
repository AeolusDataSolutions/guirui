"use client"

import { type ReactNode, useEffect, useRef, useState } from "react"

// Browser lazy-loading can start while the streamed catalog still has its
// shorter placeholder. Wait until this story approaches the viewport.
export default function StoryPicture({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!frame.current || !window.IntersectionObserver) {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setVisible(true)
      observer.disconnect()
    }, { rootMargin: "320px" })
    observer.observe(frame.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={frame} className="absolute inset-0">
      {visible ? <picture>{children}</picture> : (
        <noscript><picture>{children}</picture></noscript>
      )}
    </div>
  )
}
