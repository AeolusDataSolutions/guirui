type Listener = () => void

let nudgeVisible = false
const listeners = new Set<Listener>()

export function getShippingNudgeVisible(): boolean {
  return nudgeVisible
}

export function setShippingNudgeVisible(next: boolean): void {
  if (nudgeVisible === next) {
    return
  }

  nudgeVisible = next
  listeners.forEach((listener) => listener())
}

export function subscribeShippingNudge(listener: Listener): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}
