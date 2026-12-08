import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { parseKey } from '../../booth/result.ts'
import { RECIPES } from '../../content/recipes.ts'
import { minLabel } from '../art/phrases.ts'
import { Slash, Styrene } from '../art/Styrene.tsx'
import { PRODUCTS } from '../content/products.ts'
import { buildRecipe } from '../content/recipe.ts'
import { LIBRARY_STEPS, stepTitle } from '../content/stepNames.ts'
import { AppContext } from '../context.ts'
import type { Stamps } from '../state.ts'
import { BleedStrand, strandLoops } from '../ui/BleedStrand.tsx'
import { Button } from '../ui/Button.tsx'
import { BOTTOM_BAR } from '../ui/layout.ts'
import { stepLoops } from '../ui/loops.ts'
import { needsRoom, ProductCard } from '../ui/ProductCard.tsx'
import { pageStep } from './labelLogic.ts'
import { lockAxis, pageOffset, releaseCloses, releaseSpeed, sheetOffset, swipeTurn, thirdTurn } from './swipe.ts'
import type { ScreenProps } from './types.ts'

const NO_STAMPS: Stamps = {}
const NO_OWNED: string[] = []

interface Page {
  /** The step's Korean name (the subline) and its English headline in Styrene outlines (content/stepNames.ts). */
  ko: string
  en?: string
  lines: string[]
  minutes?: number
  pick?: { name: string; brand: string; why: string; texture: string; photo?: string } | null
  /** The pick is the visitor's own product (내 제품). */
  owned?: boolean
}

/** A tap on these is theirs, never a page turn: the buttons, and whatever is marked (the product box). */
const OWN_TAP = 'button, a, [data-no-turn]'
/** The [다음 ›] and [‹ 이전] row: the Recipe screen's buttons' place (54 px in, 49 px up), so [레시피 시작] becomes [다음]. */
const ROW_BOTTOM = 49

/**
 * One step per screen. recipeId 'mine' pages the visitor's own recipe; any other id pages that library recipe.
 *
 * The typesetting (owner, 12/06 round 10): the strand across the screen at the Recipe screen's place, the step's English
 * name as the headline (Styrene outlines, 43 px) with its minutes at the right end of the line, the Korean name under it
 * as the tabs' sublines are, then the step's lines at 1.5 line height and its product. The count sits small between
 * [‹ 이전] (light, from step 2) and [다음 ›]. On the last step [다음] is the way out: [앱 둘러보기 ›] into the app when the
 * pager was opened from the Recipe screen (the label's first visit), [나가기] back to where it was opened otherwise.
 */
export function Steps({ state, dispatch }: ScreenProps) {
  const detail = state.detail
  const key = state.visit?.key ?? 'C22-L'
  const stamps = state.visit?.stamps ?? NO_STAMPS
  const owned = state.visit?.owned ?? NO_OWNED
  const id = detail?.kind === 'steps' ? detail.recipeId : 'mine'
  const enter = detail?.kind === 'steps' ? detail.enter : undefined
  const pages: Page[] = useMemo(() => {
    const other = id === 'mine' ? undefined : RECIPES.find((r) => r.id === id)
    if (other) return other.steps.map((s, i) => ({ ...stepTitle(LIBRARY_STEPS[other.id]?.[i], i + 1), lines: [s.text], minutes: s.minutes }))
    return buildRecipe(key, stamps, PRODUCTS, owned).steps.map((s) => ({ ...stepTitle(s.title, s.n), lines: s.lines, minutes: s.minutes, pick: s.pick, owned: s.owned }))
  }, [id, key, stamps, owned])
  const [i, setI] = useState(0)
  const { curl } = parseKey(key)
  const page = pages[i]
  const last = i === pages.length - 1
  // opened over the Recipe screen ([레시피 시작]): the visit's first pass, which goes on into the app at the end
  const fromLabel = state.screen === 'recipe'
  // one height for the cards from page to page (owner, 12/05 round 8)
  const room = needsRoom(pages.flatMap((p) => (p.pick ? [{ ...p.pick, mine: p.owned }] : [])))
  const turn = (dir: 1 | -1) => setI((n) => pageStep(n, dir, pages.length))
  // the last step turns no further (its way out is the button), the first no further back
  const canTurn = (dir: 1 | -1) => (dir === 1 ? !last : i > 0)
  const close = () => dispatch({ type: 'back' })
  const g = usePagerGestures(close, turn, canTurn)

  return (
    <div
      ref={g.ref}
      data-testid="screen-steps"
      data-drag={g.mode}
      data-step={i + 1}
      data-recipe={id}
      className="absolute inset-0 z-30 flex flex-col overflow-hidden bg-page text-burgundy"
      style={g.style}
      {...g.handlers}
    >
      {/* what is on the sheet, which pops in (or fades in) over the sheet's own page colour when 오늘's [레시피 시작 ›]
          grew over the screen first (owner, 12/06 round 15; Tabs.tsx), as a mood's recipe does on its page */}
      <div
        className={`flex min-h-0 flex-1 flex-col ${enter === 'pop' ? 'origin-[50%_35%] animate-pop' : enter === 'fade' ? 'animate-fade-in' : ''}`}
        data-testid="steps-body"
      >
        {/* the stamp picker's × at the top right (owner, 12/05 round 7), the × itself on the buttons' right edge */}
        <div className="relative h-[147px] shrink-0">
          <button
            type="button"
            aria-label="닫기"
            className="absolute right-[25px] top-[44px] flex h-[88px] w-[88px] items-center justify-center font-pyeojin text-display font-bold leading-none text-burgundy active:opacity-60"
            onClick={close}
            data-testid="steps-x"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {/* the strand where the Recipe screen has it, both ends off the screen's edges; each step rests on a whole loop,
          the visible loops shared out over the steps (owner, 12/06 round 11) */}
        <div className="flex h-[60px] shrink-0 flex-col justify-end">
          <BleedStrand curl={curl} loops={stepLoops(i, pages.length, strandLoops(curl).visible)} data-testid="steps-strand" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col pl-[67px] pr-[54px] pt-[83px]" style={g.pageStyle} data-testid="steps-page">
          <h2 className="flex items-end justify-between gap-8">
            {page.en ? (
              <Styrene text={page.en} block className="text-headline" data-testid="steps-title" />
            ) : (
              <span className="text-headline font-semibold leading-none" data-testid="steps-title">
                {page.ko}
              </span>
            )}
            {page.minutes ? <Styrene text={minLabel(page.minutes)} block className="shrink-0 text-sub" data-testid="steps-minutes" /> : null}
          </h2>
          {page.en && (
            <p className="mt-[18px] text-sub font-medium leading-none" data-testid="steps-ko">
              {page.ko}
            </p>
          )}
          <div className="mt-[44px]" data-testid="steps-lines">
            {page.lines.map((l, li) => (
              <p key={`${li}:${l}`} className="text-nav leading-[1.5]">
                {l}
              </p>
            ))}
          </div>
          {page.pick && (
            <div className="mt-[48px]" data-no-turn data-testid="steps-product">
              <ProductCard size="m" name={page.pick.name} brand={page.pick.brand} why={page.pick.why} texture={page.pick.texture} photo={page.pick.photo} mine={page.owned} room={room} />
            </div>
          )}
        </div>
        {/* the bottom bar (ui/layout.ts): [‹ 이전] light on the left, the count small in the middle, [다음 ›] on the right */}
        <div className="relative shrink-0" style={{ height: BOTTOM_BAR }}>
          {i > 0 && (
            <div className="absolute left-[43px]" style={{ bottom: ROW_BOTTOM }}>
              <Button kind="ghost" size="bar" back onPress={() => turn(-1)} data-testid="steps-prev">
                이전
              </Button>
            </div>
          )}
          {/* Styrene outlines; the trial font has no slash, so it is drawn */}
          <span
            className="absolute left-1/2 flex -translate-x-1/2 items-end text-caption"
            style={{ bottom: ROW_BOTTOM + 52 - 0.355 * 21 }}
            role="img"
            aria-label={`${i + 1}/${pages.length}`}
            data-testid="steps-count"
          >
            <Styrene text={String(i + 1)} block />
            <Slash />
            <Styrene text={String(pages.length)} block />
          </span>
          <div className="absolute right-[54px]" style={{ bottom: ROW_BOTTOM }}>
            <Button kind="primary" size="bar" forward={!last || fromLabel} onPress={last ? () => dispatch(fromLabel ? { type: 'recipeDone' } : { type: 'back' }) : () => turn(1)} data-testid="steps-next">
              {last ? (fromLabel ? '앱 둘러보기' : '나가기') : '다음'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * The pager's gestures, all in the visitor's directions (with the iPad's flipped display, settings.flip, the screen's
 * are turned round). A finger locks to the axis it moved most along after AXIS_LOCK px (swipe.ts):
 *
 * - down: the sheet follows it, and let go past a quarter of its height or flicked, slides away and closes (owner,
 *   12/05 round 7); otherwise it springs back. Up does nothing.
 * - sideways: the page follows it a little, and let go far or fast enough, turns (left = next, right = previous;
 *   owner, 12/06 round 10). Where there is no page to turn to it hardly moves and springs back.
 * - a tap on empty space: the side thirds turn the page (left third back, right third on). Buttons and the product box
 *   keep their own taps; a drag is never a tap on what it started on.
 *
 * Reduced motion: the sheet and the page still follow the finger (that is the finger, not an animation), but close and
 * spring back without sliding.
 */
function usePagerGestures(close: () => void, turn: (dir: 1 | -1) => void, canTurn: (dir: 1 | -1) => boolean) {
  const { settings } = useContext(AppContext)
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; axis: 'x' | 'down' | 'up' | null; moves: { t: number; x: number; y: number }[] } | null>(null)
  const dragged = useRef(false)
  const offset = useRef(0)
  const [dy, setDy] = useState(0)
  const [dx, setDx] = useState(0)
  const [mode, setMode] = useState<'rest' | 'drag' | 'back' | 'out'>('rest')
  const [slide, setSlide] = useState<'rest' | 'drag' | 'back'>('rest')
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const at = (e: { clientX: number; clientY: number }) => (settings.flip ? { x: -e.clientX, y: -e.clientY } : { x: e.clientX, y: e.clientY })
  const move = (y: number) => {
    offset.current = y
    setDy(y)
  }
  const closed = useRef(false)
  const finish = () => {
    if (closed.current) return
    closed.current = true
    close()
  }
  useEffect(() => {
    if (mode !== 'out') return
    const t = setTimeout(finish, 320) // in case transitionend never comes
    return () => clearTimeout(t)
  })

  const handlers = {
    onPointerDown(e: React.PointerEvent) {
      if (drag.current || mode === 'out') return
      const p = at(e)
      drag.current = { id: e.pointerId, x: p.x, y: p.y, axis: null, moves: [{ t: e.timeStamp, x: p.x, y: p.y }] }
      dragged.current = false
    },
    onPointerMove(e: React.PointerEvent) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      const p = at(e)
      const mx = p.x - d.x
      const my = p.y - d.y
      if (!d.axis) {
        const axis = lockAxis(mx, my)
        if (!axis) return
        d.axis = axis === 'x' ? 'x' : my > 0 ? 'down' : 'up'
        dragged.current = true
        ref.current?.setPointerCapture?.(e.pointerId)
        if (d.axis === 'down') setMode('drag')
        if (d.axis === 'x') setSlide('drag')
      }
      d.moves.push({ t: e.timeStamp, x: p.x, y: p.y })
      if (d.axis === 'down') move(sheetOffset(my))
      else if (d.axis === 'x') setDx(pageOffset(mx, canTurn(mx < 0 ? 1 : -1)))
    },
    onPointerUp(e: React.PointerEvent) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      drag.current = null
      if (d.axis === 'x') {
        const mx = at(e).x - d.x
        const dir = e.type === 'pointerup' ? swipeTurn(mx, releaseSpeed(d.moves.map((m) => ({ t: m.t, y: m.x })), e.timeStamp)) : 0
        if (dir !== 0 && canTurn(dir)) {
          turn(dir)
          setSlide('rest') // the next page stands in place at once
        } else setSlide(reduce ? 'rest' : 'back')
        setDx(0)
        return
      }
      if (d.axis !== 'down') return
      const h = ref.current?.offsetHeight ?? 1
      if (e.type === 'pointerup' && releaseCloses(offset.current, h, releaseSpeed(d.moves, e.timeStamp))) {
        if (reduce) return finish()
        setMode('out')
        move(h)
      } else {
        setMode(reduce ? 'rest' : 'back')
        move(0)
      }
    },
    onPointerCancel(e: React.PointerEvent) {
      handlers.onPointerUp(e)
    },
    // the tap that ends a drag is not a tap
    onClickCapture(e: React.MouseEvent) {
      if (!dragged.current) return
      dragged.current = false
      e.stopPropagation()
      e.preventDefault()
    },
    // a tap on empty space: the visitor's left third goes back, the right third on
    onClick(e: React.MouseEvent) {
      if ((e.target as Element).closest(OWN_TAP) || !ref.current) return
      const r = ref.current.getBoundingClientRect()
      const share = (e.clientX - r.left) / r.width
      const dir = thirdTurn(settings.flip ? 1 - share : share)
      if (dir !== 0 && canTurn(dir)) turn(dir)
    },
    onTransitionEnd(e: React.TransitionEvent) {
      if (e.target !== ref.current) return
      if (mode === 'out') finish()
      else if (mode === 'back') setMode('rest')
    },
  }
  const style: React.CSSProperties = {
    touchAction: 'none',
    transform: dy ? `translateY(${dy}px)` : undefined,
    transition: mode === 'drag' || reduce ? 'none' : `transform ${mode === 'out' ? 260 : 300}ms cubic-bezier(0.2, 0.8, 0.2, 1)`,
  }
  const pageStyle: React.CSSProperties = {
    transform: dx ? `translateX(${dx}px)` : undefined,
    transition: slide === 'back' ? 'transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none',
  }
  return { ref, mode, style, pageStyle, handlers }
}
