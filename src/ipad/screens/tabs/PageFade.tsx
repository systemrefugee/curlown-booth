import { BOTTOM_BAR } from '../../ui/layout.ts'

/** The fade's height: the last 100 px above the nav (both reading files: 3160 -> 3260 over the tiles, 1024 -> 1124 over the text). */
export const FADE_H = 100

/**
 * The page fading into the nav (owner's files, 12/06 round 14: 읽을거리 and the article page): over the last FADE_H px
 * above the nav, what scrolls under it goes from clear to the page's colour. It takes no taps. A page that has it ends
 * its scroll area with at least FADE_H of room, so its last line can come out from under it.
 */
export function PageFade() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 z-[1]"
      // the scheme's own variable: --color-page is resolved once at the root (ipad.css, @theme inline)
      style={{
        bottom: BOTTOM_BAR,
        height: FADE_H,
        background: 'linear-gradient(to bottom, transparent, var(--scheme-page))',
      }}
      data-testid="page-fade"
    />
  )
}
