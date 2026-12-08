// The designer's icons, wordmark and patterns (symbol_261126_1.ai) and the label's hair silhouettes
// (label-design-261118-3-outlinedai.ai), drawn from the paths in art.generated.ts; the small symbol, the nav icons,
// the chevron and the dots of the 오늘 file (design.generated.ts). Colour is currentColor, except the pattern tiles,
// which keep their own colours.
import { useId } from 'react'
import { ICONS, SILHOUETTES, WORDMARK, type Art, type IconName, type SilhouetteId } from '../art.generated.ts'
import { CHEVRON, DOT_TILE, NAV_ICONS, SMALL_SYMBOL, type DesignArt, type NavIconName } from './design.generated.ts'
import { RETURN_BOX, RETURN_D, RETURN_HEIGHT_PT } from './returnIcon.ts'

// the eight pattern tiles of artboard "Artboard 8", p1–p8 in reading order (scripts/ipad/extract_art.py)
const PATTERN_URL = Object.entries(import.meta.glob<string>('./patterns/*.svg', { eager: true, query: '?url', import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
  .map(([, url]) => url)

function Paths({ art }: { art: Art }) {
  return art.paths.map((d, i) => <path key={i} d={d} fill="currentColor" />)
}

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox={ICONS[name].box.join(' ')} className={className} aria-hidden="true" focusable="false">
      <Paths art={ICONS[name]} />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox={WORDMARK.box.join(' ')} className={className} role="img" aria-label="CURLOWN">
      <Paths art={WORDMARK} />
    </svg>
  )
}

/**
 * The small C symbol, the designer's version for small sizes (오늘 file, top left): everywhere the symbol is small, the
 * header, "내 [C]-타입", "MY [C]-TYPE IS…", the 내 컬 sticker. The big main symbol (art.generated.ts SYMBOL) is drawn
 * nowhere at the moment. Inline (the default) it is the height of the text around it; a className can set its size,
 * but not its display or vertical alignment (inline styles, so Tailwind's preflight can't break the line).
 */
export function SmallSymbol({ className, block }: { className?: string; block?: boolean }) {
  const [, , w, h] = SMALL_SYMBOL.box
  return (
    <svg viewBox={SMALL_SYMBOL.box.join(' ')} className={className} height="1em" width={`${(w / h).toFixed(3)}em`}
      style={block ? { display: 'block' } : { display: 'inline-block', verticalAlign: '-0.14em' }} aria-hidden="true" focusable="false">
      <path d={SMALL_SYMBOL.d} fill="currentColor" />
    </svg>
  )
}

/**
 * A bottom-nav icon from the 오늘 file, at the file's size scaled to the screen (PT) times `scale`, centred in its
 * box. 'home' is the owner's own return icon (returnIcon.ts), at the height of the one it replaces.
 */
export const PT = 1024 / 738.61
export function NavIcon({ name, scale = 1, className }: { name: NavIconName | 'home'; scale?: number; className?: string }) {
  if (name === 'home') {
    const h = RETURN_HEIGHT_PT * PT * scale
    return (
      <svg viewBox={RETURN_BOX.join(' ')} width={(h * RETURN_BOX[2]) / RETURN_BOX[3]} height={h} className={className} aria-hidden="true" focusable="false">
        <path d={RETURN_D} fill="currentColor" />
      </svg>
    )
  }
  const a: DesignArt = NAV_ICONS[name]
  return (
    <svg viewBox={a.box.join(' ')} width={a.box[2] * PT * scale} height={a.box[3] * PT * scale} className={className} aria-hidden="true" focusable="false">
      <path d={a.d} fill="currentColor" />
    </svg>
  )
}

/**
 * The file's › (the rightChevron glyph of its Pyeojin Gothic SemiBold), as a shape: it sits on the baseline at the
 * size of the text around it, in its colour. No font has to have the glyph.
 */
export function Chevron({ className, back }: { className?: string; back?: boolean }) {
  const top = 0.7
  const bottom = 0.05
  return (
    <svg viewBox={`0 ${-top} ${CHEVRON.advance} ${top + bottom}`} width={`${CHEVRON.advance}em`} height={`${top + bottom}em`} className={className}
      style={{ display: 'inline-block', verticalAlign: `${-bottom}em`, transform: back ? 'scaleX(-1)' : undefined }} aria-hidden="true" focusable="false">
      <path d={CHEVRON.d} fill="currentColor" />
    </svg>
  )
}

/**
 * The 오늘 file's dot pattern behind a whole screen, lined up with the file (scaled by PT) from the screen's top-left
 * corner. Its colour is the scheme's dots (ipad.css, --color-dots). Decorative: touches pass through.
 */
export function DotField({ className }: { className?: string }) {
  const id = useId()
  const k = PT
  return (
    <svg className={className} width="100%" height="100%" aria-hidden="true" focusable="false" style={{ pointerEvents: 'none' }}>
      <defs>
        <pattern id={id} patternUnits="userSpaceOnUse" x={-DOT_TILE.x * k} y={-DOT_TILE.y * k} width={DOT_TILE.w * k} height={DOT_TILE.h * k}>
          <path d={DOT_TILE.d} transform={`scale(${k.toFixed(5)})`} fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

/**
 * The label's hair silhouette for a curl and length, e.g. 'C-L'. All six share one frame, as on the printed label.
 * ? types ('Q-L', 'N-S', …) have no silhouette (the label shows a "준비 중" box): they get the question icon, centred
 * in the same frame at about 45 % of its height.
 */
export function Silhouette({ id, className }: { id: string; className?: string }) {
  const art = Object.prototype.hasOwnProperty.call(SILHOUETTES, id) ? SILHOUETTES[id as SilhouetteId] : null
  const frame = SILHOUETTES['W-L'].box
  if (art) {
    return (
      <svg viewBox={art.box.join(' ')} className={className} aria-hidden="true" focusable="false">
        <Paths art={art} />
      </svg>
    )
  }
  const q = ICONS.question
  const k = (0.45 * frame[3]) / q.box[3]
  const x = frame[0] + frame[2] / 2 - (q.box[0] + q.box[2] / 2) * k
  const y = frame[1] + frame[3] / 2 - (q.box[1] + q.box[3] / 2) * k
  return (
    <svg viewBox={frame.join(' ')} className={className} aria-hidden="true" focusable="false">
      <g transform={`translate(${x.toFixed(3)} ${y.toFixed(3)}) scale(${k.toFixed(5)})`}>
        <Paths art={q} />
      </g>
    </svg>
  )
}

/** Pattern tile `index` (0–7, wrapping), covering its box. Decorative: touches go to what is behind it. */
export function Pattern({ index, className }: { index: number; className?: string }) {
  const n = PATTERN_URL.length
  return (
    <img src={PATTERN_URL[((Math.trunc(index) % n) + n) % n]} alt="" draggable={false} className={className}
      style={{ objectFit: 'cover', pointerEvents: 'none' }} />
  )
}
