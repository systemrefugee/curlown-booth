import { useEffect } from 'react'
import { useStore } from '../app/StoreContext'
import { splash } from '../content/copy'
import { edgeClass, Paperclip, Tagline, Wordmark } from '../ui/pattern'
import { ScreenTitle } from '../ui/primitives'

const MIN_MS = 2000
const MAX_MS = 4000

/**
 * Pattern_261101 page 1: the brand label, centered on chocolate. Waits for the
 * fonts (2–4s) so the next screen never flashes unstyled text.
 */
export function Splash() {
  const { dispatch } = useStore()

  useEffect(() => {
    let cancelled = false
    let fontsReady = false
    let minElapsed = false
    const advance = () => {
      if (!cancelled) dispatch({ type: 'SPLASH_DONE' })
    }
    const min = window.setTimeout(() => {
      minElapsed = true
      if (fontsReady) advance()
    }, MIN_MS)
    const max = window.setTimeout(advance, MAX_MS)
    document.fonts.ready.then(() => {
      fontsReady = true
      if (minElapsed) advance()
    })
    return () => {
      cancelled = true
      window.clearTimeout(min)
      window.clearTimeout(max)
    }
  }, [dispatch])

  return (
    // The label sits on the screen's center line, which is 12px above the app area's.
    <div className="surface-dark flex h-full flex-col items-center justify-center bg-chocolate pb-6">
      <div className={`anim-card-rise relative bg-cream text-chocolate ${edgeClass('label')}`} style={{ width: 293.6, height: 145.4 }}>
        <Paperclip className="absolute" style={{ left: 2.1, top: -24.9 }} />
        <div className="flex h-full flex-col items-center justify-center gap-[14px] pt-1.5">
          <ScreenTitle>
            <Wordmark />
          </ScreenTitle>
          <Tagline />
        </div>
      </div>
      <p role="status" className="sr-only">
        {splash.status}
      </p>
    </div>
  )
}
