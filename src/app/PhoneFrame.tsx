import { useEffect, useState, type ReactNode } from 'react'

export type Surface = 'chocolate' | 'cream' | 'sky' | 'oat' | 'sage' | 'pink'

const surfaceBg: Record<Surface, string> = {
  chocolate: 'bg-chocolate',
  cream: 'bg-cream',
  sky: 'bg-sky',
  oat: 'bg-oat',
  sage: 'bg-sage',
  pink: 'bg-pink',
}

export const SCREEN = { width: 393, height: 852, statusBar: 59, homeIndicator: 34, bezel: 12 }
const OUTER = { width: SCREEN.width + 2 * SCREEN.bezel, height: SCREEN.height + 2 * SCREEN.bezel }

export function useViewport() {
  const read = () => ({ width: window.innerWidth, height: window.innerHeight })
  const [size, setSize] = useState(read)
  useEffect(() => {
    const onResize = () => setSize(read())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return size
}

/** Below 600px the app runs full-bleed; above it, a framed iPhone 15 scaled to fit the height. */
export function frameScale(viewport: { width: number; height: number }, availableWidth: number) {
  return Math.min(1, (viewport.height - 48) / OUTER.height, (availableWidth - 48) / OUTER.width)
}

export function StatusBar({ surface }: { surface: Surface }) {
  const light = surface === 'chocolate'
  return (
    <div
      aria-hidden="true"
      className={`relative flex h-[59px] shrink-0 items-center justify-between px-9 pt-1 ${surfaceBg[surface]} ${
        light ? 'text-cream' : 'text-ink'
      }`}
    >
      <span className="w-14 text-center text-[17px] font-semibold">9:41</span>
      <span className="absolute top-[11px] left-1/2 h-[37px] w-[126px] -translate-x-1/2 rounded-full bg-ink" />
      <span className="flex items-center gap-1.5">
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
          <path d="M8 2.6c2.3 0 4.4.9 5.9 2.4l1.1-1.1A9.9 9.9 0 0 0 8 1 9.9 9.9 0 0 0 1 3.9L2.1 5A8.3 8.3 0 0 1 8 2.6Zm0 3.3c1.4 0 2.6.5 3.6 1.4l1.1-1.1A6.7 6.7 0 0 0 8 4.3a6.7 6.7 0 0 0-4.7 1.9l1.1 1.1c1-.9 2.2-1.4 3.6-1.4Zm0 3.3c.5 0 1 .2 1.3.5L8 11 6.7 9.7c.3-.3.8-.5 1.3-.5Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" stroke="currentColor" opacity="0.4" />
          <rect x="2" y="2" width="20" height="9" rx="2" fill="currentColor" />
          <path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="currentColor" opacity="0.4" />
        </svg>
      </span>
    </div>
  )
}

export function HomeIndicator({ surface }: { surface: Surface }) {
  return (
    <div aria-hidden="true" className={`flex h-[34px] shrink-0 items-end justify-center pb-2 ${surfaceBg[surface]}`}>
      <span className={`h-[5px] w-[134px] rounded-full ${surface === 'chocolate' ? 'bg-cream' : 'bg-ink'}`} />
    </div>
  )
}

/**
 * The device: a 393×852 screen in a 12px chocolate bezel with a simulated status
 * bar and home indicator, or the bare app at 100dvh with real safe-area insets.
 */
export function PhoneFrame({
  fullBleed,
  scale,
  top,
  bottom,
  children,
}: {
  fullBleed: boolean
  scale: number
  top: Surface
  bottom: Surface
  children: ReactNode
}) {
  if (fullBleed) {
    return (
      <div className={`flex h-dvh w-full flex-col overflow-hidden ${surfaceBg[bottom]}`}>
        <div className={`shrink-0 ${surfaceBg[top]}`} style={{ height: 'env(safe-area-inset-top)' }} />
        <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
        <div className={`shrink-0 ${surfaceBg[bottom]}`} style={{ height: 'env(safe-area-inset-bottom)' }} />
      </div>
    )
  }
  return (
    // zoom (not transform) so the scaled layout snaps to whole pixels and same-color edges don't seam.
    <div
      className="shrink-0 rounded-bezel bg-chocolate p-3"
      style={{ width: OUTER.width, height: OUTER.height, zoom: scale }}
    >
      {/* Bezel-colored backing, so anti-aliased screen edges blend into the bezel instead of showing a light line. */}
      <div className="relative flex h-[852px] w-[393px] flex-col overflow-hidden rounded-screen bg-chocolate">
        <StatusBar surface={top} />
        <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
        <HomeIndicator surface={bottom} />
      </div>
    </div>
  )
}
