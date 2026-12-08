import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Styrene } from '../art/Styrene.tsx'
import { STAMP_QUESTIONS } from '../content/stamps.ts'
import type { StampKind } from '../state.ts'
import { STAMP_COMBOS } from '../ui/CircleButton.tsx'
import { floatSpots } from './labelLogic.ts'

/** A floating letter's circle. Its letter keeps the slot's proportion (54 px in 168), so it lands looking the same. */
export const FLOAT = 128
const LETTER_EM = 54 / 168
/** The row: the circles' gap, their bottoms over the slot's title, the middle ones' lift; the card's edges. */
const GAP = 30
const ABOVE = 26
const LIFT = 20
const EDGE = 56
/** The flight into the slot, the stamp's squash, the ink ring, and how long the layer stays after the 쿵. */
const FLY_MS = 360
const THUD_MS = 300
const INK_MS = 420
/** Each combo's background as a text colour (the ink ring's), literal so Tailwind keeps them. */
const INK = ['text-periwinkle', 'text-lavender', 'text-pink', 'text-burgundy', 'text-pink']

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** An element's layout box in `root`'s px (offsets, so a turned display (settings.flip) changes nothing). */
function layoutBox(el: HTMLElement, root: HTMLElement): Box {
  let x = 0
  let y = 0
  for (let e: HTMLElement | null = el; e && e !== root; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft
    y += e.offsetTop
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight }
}

/** The label's parts the letters move against: the screen, the tapped slot (title and circle), its circle, the slots' row. */
export interface FloatEls {
  root: HTMLElement
  slot: HTMLElement
  disc: HTMLElement
  row: HTMLElement
}

/**
 * The stamp's letters, floating (owner, 12/06 round 17, in place of the sheet of questions and descriptions: "빈 도장
 * 자리를 누르면 2-4개의 알파벳들 … 원형이 둥둥 떠있는데 … 그중에 자기 걸 누르면 걔가 그 원형으로 들어가서 쿵 찍히는 식으로").
 *
 * - They come out of the slot to fixed spots in a shallow arc above it (floatSpots) and hover there (ipad.css, bob),
 *   each letter in its own combo (Visit.letterCombos). The stamp the slot already has wears a thin ring.
 * - A tap on a letter flies it into the slot (FLY_MS, a little arc, speeding up), the others drop away; it lands a
 *   touch large and the slot, filled now in that letter's colour, squashes like a rubber stamp (1.15 → 0.9 → 1.04 →
 *   1), an ink ring in its colour spreads from it, an empty slot's dotted ring pops off, and the row jolts 3 px.
 * - The stamp's own letter again, or a tap anywhere else, closes it with no change. While a letter flies nothing takes
 *   a tap. With reduced motion the letters do not hover and a pick fills the slot at once, fading in.
 */
export function StampFloat({
  kind,
  current,
  letterCombos,
  els,
  reduced,
  onPick,
  onClose,
}: {
  kind: StampKind
  current: string | undefined
  letterCombos: Record<string, number>
  els(): FloatEls
  reduced: boolean
  /** Stores the stamp; called inside flushSync, so the slot shows it before the squash starts. */
  onPick(letter: string): void
  onClose(): void
}) {
  const letters = STAMP_QUESTIONS[kind].options.map((o) => o.letter)
  const [spots, setSpots] = useState<{ x: number; y: number }[] | null>(null)
  const [disc, setDisc] = useState<Box | null>(null)
  const [flying, setFlying] = useState<string | null>(null)
  const [ink, setInk] = useState<{ combo: number; empty: boolean } | null>(null)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const ring = useRef<HTMLSpanElement>(null)
  const dots = useRef<SVGSVGElement>(null)
  const alive = useRef(true)
  const anims = useRef<Animation[]>([])
  const timer = useRef(0)
  const play = (a: Animation) => (anims.current.push(a), a)

  useEffect(
    () => {
      // (again after React's development double mount, which runs the cleanup once)
      alive.current = true
      return () => {
        alive.current = false
        clearTimeout(timer.current)
        anims.current.forEach((a) => a.cancel())
      }
    },
    [],
  )
  // where the slot is, and so where the letters sit
  useLayoutEffect(() => {
    const { root, slot, disc } = els()
    const s = layoutBox(slot, root)
    const d = layoutBox(disc, root)
    setDisc(d)
    setSpots(floatSpots({ n: letters.length, cx: d.x + d.w / 2, top: s.y, left: EDGE, right: root.offsetWidth - EDGE, size: FLOAT, gap: GAP, above: ABOVE, lift: LIFT }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // out of the slot, one after another, each overshooting a little into place (the boing's spring)
  useLayoutEffect(() => {
    if (!spots || !disc) return
    const cx = disc.x + disc.w / 2
    const cy = disc.y + disc.h / 2
    refs.current.forEach((el, i) => {
      if (!el) return
      const s = spots[i]
      play(
        reduced
          ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out', fill: 'backwards' })
          : el.animate(
              [
                { transform: `translate(${cx - s.x}px, ${cy - s.y}px) scale(0.3)`, opacity: 0 },
                { transform: 'translate(0px, 0px) scale(1.08)', opacity: 1, offset: 0.7 },
                { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
              ],
              { duration: 380, delay: i * 50, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'backwards' },
            ),
      )
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots])
  // the ink, once the stamp is down
  useLayoutEffect(() => {
    if (!ink) return
    if (ring.current)
      play(ring.current.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.45)', opacity: 0 }], { duration: INK_MS, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' }))
    if (dots.current)
      play(dots.current.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ink])

  const land = (letter: string, combo: number, flier?: HTMLElement) => {
    const { disc: slot, row } = els()
    const empty = !current
    flushSync(() => onPick(letter))
    if (flier) flier.style.visibility = 'hidden'
    if (reduced) {
      play(slot.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }))
      timer.current = window.setTimeout(() => alive.current && onClose(), 200)
      return
    }
    play(
      slot.animate(
        [
          { transform: 'scale(1.15)' },
          { transform: 'scale(0.9)', offset: 0.35, easing: 'cubic-bezier(0.3, 0, 0.4, 1)' },
          { transform: 'scale(1.04)', offset: 0.7 },
          { transform: 'scale(1)' },
        ],
        { duration: THUD_MS, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
      ),
    )
    play(
      row.animate([{ transform: 'translateY(0px)' }, { transform: 'translateY(3px)', offset: 0.3 }, { transform: 'translateY(-1px)', offset: 0.65 }, { transform: 'translateY(0px)' }], {
        duration: 200,
        easing: 'ease-out',
      }),
    )
    setInk({ combo, empty })
    timer.current = window.setTimeout(() => alive.current && onClose(), INK_MS)
  }

  const pick = (letter: string, i: number) => {
    if (flying || ink) return
    if (letter === current) return onClose()
    const combo = letterCombos[letter]
    const el = refs.current[i]
    if (reduced || !el || !spots || !disc) return land(letter, combo)
    setFlying(letter)
    refs.current.forEach((o, j) => {
      if (o && j !== i) play(o.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(16px) scale(0.85)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }))
    })
    const s = spots[i]
    const dx = disc.x + disc.w / 2 - s.x
    const dy = disc.y + disc.h / 2 - s.y
    const k = (disc.w / FLOAT) * 1.15
    const f = play(
      el.animate(
        [
          { transform: 'translate(0px, 0px) scale(1)' },
          { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 36}px) scale(${(1 + k) / 2})`, offset: 0.45 },
          { transform: `translate(${dx}px, ${dy}px) scale(${k})` },
        ],
        { duration: FLY_MS, easing: 'cubic-bezier(0.45, 0, 0.8, 0.45)', fill: 'forwards' },
      ),
    )
    f.onfinish = () => alive.current && land(letter, combo, el)
  }

  return (
    <div
      className="absolute inset-0 z-10"
      data-testid="stamp-float"
      data-kind={kind}
      data-flying={flying ?? ''}
      data-landed={ink ? 'true' : undefined}
      onClick={() => !flying && !ink && onClose()}
    >
      {spots &&
        letters.map((l, i) => {
          const s = spots[i]
          const combo = letterCombos[l]
          return (
            <button
              key={l}
              ref={(e) => {
                refs.current[i] = e
              }}
              type="button"
              aria-label={`${STAMP_QUESTIONS[kind].title} ${l}`}
              className={`absolute ${flying ? 'pointer-events-none' : ''}`}
              style={{ left: s.x - FLOAT / 2, top: s.y - FLOAT / 2, width: FLOAT, height: FLOAT, zIndex: flying === l ? 1 : undefined }}
              onClick={(e) => {
                e.stopPropagation()
                pick(l, i)
              }}
              data-testid={`float-${l}`}
              data-combo={combo}
              data-current={l === current ? 'true' : undefined}
            >
              <span
                className={`relative flex h-full w-full items-center justify-center rounded-full ${STAMP_COMBOS[combo]} ${reduced ? '' : 'animate-bob motion-reduce:animate-none'}`}
                // in flight the hover stops where it is, so nothing jumps
                style={{ animationDelay: `${-i * 0.55}s`, animationPlayState: flying ? 'paused' : undefined }}
                data-testid="float-disc"
              >
                {/* the stamp the slot has now: a thin ring around its letter */}
                {l === current && (
                  <svg className="absolute -inset-[10px] overflow-visible text-burgundy" width={FLOAT + 20} height={FLOAT + 20} aria-hidden data-testid="float-current">
                    <circle cx={FLOAT / 2 + 10} cy={FLOAT / 2 + 10} r={FLOAT / 2 + 7} fill="none" stroke="currentColor" strokeWidth={3} />
                  </svg>
                )}
                <span className="relative flex" style={{ fontSize: FLOAT * LETTER_EM }}>
                  <Styrene text={l} block />
                </span>
              </span>
            </button>
          )
        })}
      {ink && disc && (
        <>
          <span
            ref={ring}
            className={`pointer-events-none absolute rounded-full ${INK[ink.combo]}`}
            style={{ left: disc.x, top: disc.y, width: disc.w, height: disc.h, boxShadow: '0 0 0 6px currentColor' }}
            data-testid="stamp-ink"
          />
          {ink.empty && (
            <svg ref={dots} className="pointer-events-none absolute text-burgundy" style={{ left: disc.x, top: disc.y }} width={disc.w} height={disc.h} aria-hidden>
              <circle cx={disc.w / 2} cy={disc.h / 2} r={disc.w / 2 - 3} fill="none" stroke="currentColor" strokeWidth={4} strokeDasharray="0.1 11" strokeLinecap="round" />
            </svg>
          )}
        </>
      )}
    </div>
  )
}
