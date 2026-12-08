import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { describe, parseKey } from '../../booth/result.ts'
import { SmallSymbol, Silhouette } from '../art/Art.tsx'
import { LABEL_HEAD } from '../art/phrases.ts'
import { Styrene, Triad } from '../art/Styrene.tsx'
import { STYRENE } from '../art/words.generated.ts'
import { AppContext } from '../context.ts'
import { STAMP_QUESTIONS } from '../content/stamps.ts'
import { CurlStrand } from '../strand/CurlStrand.tsx'
import type { StampKind } from '../state.ts'
import { Button } from '../ui/Button.tsx'
import { STAMP_COMBOS } from '../ui/CircleButton.tsx'
import { BOTTOM_BAR } from '../ui/layout.ts'
import { Squircle } from '../ui/Squircle.tsx'
import { STAMP_KINDS, hasAnyStamp } from './labelLogic.ts'
import { StampFloat, type FloatEls } from './StampFloat.tsx'
import type { ScreenProps } from './types.ts'

const SIZE = 168
/** The small capitals' letter spacing (Tailwind's tracking-wide), kept on the outlines. */
const TRACK = 0.025
/** Reduced motion (the letters do not hover; a pick fills the slot at once). */
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The stamp's name above its circle (owner, 12/05 round 5). An empty circle is dotted like the print; a chosen one is
 * a plain filled circle, no outline, in the visit's combo for this stamp (state.ts, Visit.combos), its letter in the
 * combo's text colour. A tap floats the stamp's letters over it (StampFloat.tsx); while another stamp's letters float
 * it dims.
 */
function StampCircle({
  title,
  letter,
  combo,
  dim,
  onPress,
  slotRef,
  discRef,
}: {
  title: string
  letter?: string
  combo: number
  dim: boolean
  onPress(): void
  slotRef(e: HTMLButtonElement | null): void
  discRef(e: HTMLSpanElement | null): void
}) {
  return (
    <button
      ref={slotRef}
      type="button"
      className={`flex min-h-[88px] flex-col items-center gap-3 transition-opacity duration-200 active:opacity-80 ${dim ? 'opacity-35' : ''}`}
      onClick={onPress}
      data-testid={`stamp-${title}`}
      data-combo={letter ? combo : ''}
    >
      <span className="text-caption">
        <Styrene text={title} tracking={TRACK} />
      </span>
      <span ref={discRef} className={`relative flex items-center justify-center rounded-full ${letter ? STAMP_COMBOS[combo] : ''}`} style={{ width: SIZE, height: SIZE }}>
        {!letter && (
          <svg width={SIZE} height={SIZE} className="absolute inset-0" aria-hidden="true">
            <circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 - 3} fill="none" stroke="#4F0C28" strokeWidth={4} strokeDasharray="0.1 11" strokeLinecap="round" />
          </svg>
        )}
        <span className="relative flex text-display">{letter && <Styrene text={letter} block data-testid={`stamp-letter-${title}`} />}</span>
      </span>
    </button>
  )
}

export function Label({ state, dispatch }: ScreenProps) {
  const visit = state.visit
  const [picking, setPicking] = useState<StampKind | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const slots = useRef<Partial<Record<StampKind, HTMLButtonElement | null>>>({})
  const discs = useRef<Partial<Record<StampKind, HTMLSpanElement | null>>>({})
  const { setPickerOpen } = useContext(AppContext)
  // App's ghost-tap guard watches the picker: report it opening and closing (and closed when the label goes away).
  useLayoutEffect(() => setPickerOpen(picking !== null), [picking, setPickerOpen])
  useLayoutEffect(() => () => setPickerOpen(false), [setPickerOpen])
  const [progress, setProgress] = useState(0)
  const visitKey = visit?.key
  // a new scan while this screen is up: close the picker and draw the strand again from 0
  useEffect(() => {
    setPicking(null)
    setProgress(0)
    const t = setTimeout(() => setProgress(1), 150)
    return () => clearTimeout(t)
  }, [visitKey])
  if (!visit) return null

  const text = describe(visit.key)
  const { curl } = parseKey(visit.key)
  const done = hasAnyStamp(visit.stamps)
  // while a stamp's letters float, everything but its slot steps back (an opacity fade, no tint)
  const fade = `transition-opacity duration-200 ${picking ? 'opacity-35' : ''}`
  const els = (): FloatEls => ({ root: root.current!, slot: slots.current[picking!]!, disc: discs.current[picking!]!, row: row.current! })

  return (
    <div ref={root} data-testid="screen-label" className="absolute inset-0">
      {/* the card ends above the bottom nav (ui/layout.ts). No outline (owner, 12/05) and, since round 4, the page colour:
          the card is gone, its content keeps its place */}
      <Squircle className="absolute inset-x-12 top-12 flex flex-col items-center bg-page px-10 pt-8" style={{ bottom: BOTTOM_BAR }}>
        {/* MY C-TYPE IS… in Styrene outlines around the small C (the trial font has no ellipsis: three periods) */}
        <p className={`flex shrink-0 items-baseline text-title ${fade}`} role="img" aria-label="MY C-TYPE IS…">
          <Styrene text={LABEL_HEAD[0]} />
          <span style={{ marginLeft: `${STYRENE.space}em`, marginRight: '0.08em' }}>
            <SmallSymbol />
          </span>
          <Styrene text={LABEL_HEAD[1]} />
        </p>
        <Triad words={text.triad} className={`mt-3 shrink-0 text-heading ${fade}`} data-testid="label-triad" />
        {/* the one part that gives way when the screen is shorter than 1366 (a Safari tab's toolbars), so the stamps
            and the button keep their gap */}
        <div className={`mt-4 flex h-[260px] min-h-[150px] justify-center ${fade}`} data-testid="label-silhouette">
          <Silhouette id={text.silhouette} className="h-full w-auto text-burgundy" />
        </div>
        <p className={`shrink-0 text-display ${fade}`}>
          <Styrene text={text.code} data-testid="label-code" />
        </p>
        <p className={`shrink-0 text-heading ${fade}`}>{text.sentence}</p>
        <CurlStrand curl={curl} progress={progress} className={`mt-6 h-[100px] w-[720px] shrink-0 text-burgundy ${fade}`} />
        {/* the stamps a section under the strand, where they sat before; the button at the bottom of the card, at least
            a section under them, so the two never touch (owner, 12/05 round 6; the RECIPE FOR line is gone, round 5) */}
        <div ref={row} className="mt-section flex w-full shrink-0 justify-around" data-testid="label-stamps">
          {STAMP_KINDS.map((k) => (
            <StampCircle
              key={k}
              title={STAMP_QUESTIONS[k].title}
              letter={visit.stamps[k]}
              combo={visit.combos[k]}
              dim={picking !== null && picking !== k}
              onPress={() => picking === null && setPicking(k)}
              slotRef={(e) => {
                slots.current[k] = e
              }}
              discRef={(e) => {
                discs.current[k] = e
              }}
            />
          ))}
        </div>
        <div className={`mt-auto shrink-0 pt-section ${fade}`}>
          <Button kind={done ? 'primary' : 'secondary'} forward={done} onPress={() => dispatch({ type: 'labelDone' })} data-testid="label-done">
            {done ? '다 골랐어요' : '건너뛰기'}
          </Button>
        </div>
      </Squircle>
      {picking && (
        <StampFloat
          key={picking}
          kind={picking}
          current={visit.stamps[picking]}
          letterCombos={visit.letterCombos[picking]}
          els={els}
          reduced={reduced()}
          onPick={(value) => dispatch({ type: 'stamp', kind: picking, value })}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  )
}
