import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { findPick } from './logic.ts'
import { ArticleDetail } from './ArticleDetail.tsx'
import { MyCurl } from './MyCurl.tsx'
import { ProductDetail } from './ProductDetail.tsx'
import { Reading } from './Reading.tsx'
import { RecipeDetail } from './RecipeDetail.tsx'
import { Recipes } from './Recipes.tsx'
import { StampDetail } from './StampDetail.tsx'
import { Today } from './Today.tsx'
import { Back, Header } from './parts.tsx'
import { FADE_H, PageFade } from './PageFade.tsx'
import { neighbour, slideDir, slideMs, SPRING_MS, swipeCommits, swipeDir, dragOffset } from './tabSlide.ts'
import { boingCover, boingShape, type BoingBox } from './boing.ts'
import { DotField } from '../../art/Art.tsx'
import { PRODUCTS } from '../../content/products.ts'
import { AppContext } from '../../context.ts'
import { schemeFor, type Action, type AppState, type Detail, type Tab } from '../../state.ts'
import { BOTTOM_BAR } from '../../ui/layout.ts'
import { lockAxis, releaseSpeed } from '../swipe.ts'
import type { ScreenProps } from '../types.ts'

/**
 * The header row: the small C and CURLOWN at the 오늘 file's place (46 px from the top), or ‹ 뒤로 in a detail. Only
 * 오늘 has the wordmark (owner, 12/06 round 14): the other tabs' pages start in its place, their first heading's top
 * ROOT_TOP from the top (읽을거리 file: TODAY'S READ's baseline at 102.5); the article page has ☰ 목록 over its photo.
 */
const TOP = 120
const ROOT_TOP = 71
/** The slides' ease-out. */
const EASE = 'cubic-bezier(0.22, 0.8, 0.32, 1)'
/** A mood circle's 띠용 (owner, 12/06 round 13): it grows to cover the screen in GROW_MS, then the recipe pops in. */
const GROW_MS = 520
const POP_MS = 300
const CAL_CLOSED: AppState['cal'] = { day: null, month: false }
const noop = () => {}
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/** The disc gives way to the recipe page in this long, as the recipe pops in (a little quicker, so the pop shows). */
const HANDOVER_MS = 200
let slides = 0
/** Where a page is now (px), mid-slide included. */
const shiftOf = (el: HTMLElement | undefined) => (el ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m41 : 0)

/** What a page shows: its tab, and the detail and calendar it had. */
interface View {
  tab: Tab
  detail: Detail | null
  cal: AppState['cal']
}

/**
 * What grows over the screen (owner, 12/06 rounds 13 and 15): a mood circle, or 오늘's [레시피 시작 ›]. `el` is the
 * thing tapped (its box is where the shape starts), `radius` its corners (half its width: a circle), `look` its colour
 * classes (background and text), `content` its words, laid out in its box with `contentClass`.
 */
export interface BoingFrom {
  el: HTMLElement
  radius: number
  look: string
  content: ReactNode
  contentClass: string
}

/** A shape growing over the screen: where it was (in the tabs' own px), its look and words, and where it goes. */
export interface Boing extends BoingBox {
  look: string
  content: ReactNode
  contentClass: string
  detail: Detail
  phase: 'grow' | 'pop'
}

/**
 * One tab's page, its own colours (data-scheme) and background, so it carries them as it slides (owner, 12/06 round
 * 13): the header, the body scrolling under it, the dots behind a tab root. A detail replaces the body and puts
 * ‹ 뒤로 in the header's place. `live` is the page in use; the others (sliding out, or beside it under a finger) show
 * what they had and take no taps.
 */
function Page({
  view,
  state,
  dispatch,
  live,
  pop,
  boing,
}: {
  view: View
  state: AppState
  dispatch(a: Action): void
  live: boolean
  pop: '' | 'pop' | 'fade'
  boing?: (from: BoingFrom, detail: Detail) => void
}) {
  const visit = state.visit!
  const act = live ? dispatch : noop
  // the steps pager (App) lies over the tab, or over the recipe it was opened from, which stays as it was under it
  const detail = view.detail?.kind === 'steps' ? (view.detail.from ?? null) : view.detail
  const open = (d: NonNullable<typeof detail>) => act({ type: 'open', detail: d })

  let body: ReactNode
  if (detail?.kind === 'recipe') body = <RecipeDetail id={detail.id} visit={visit} open={open} />
  else if (detail?.kind === 'article') body = null
  else if (detail?.kind === 'product') {
    const id = detail.id
    body = <ProductDetail pick={findPick(PRODUCTS, visit.key, visit.stamps, id)} owned={visit.owned.includes(id)} onOwn={(on) => act({ type: 'own', id, on })} />
  } else if (detail?.kind === 'stamp') {
    const kind = detail.stamp
    body = <StampDetail kind={kind} visit={visit} onPick={(value) => act({ type: 'stamp', kind, value })} />
  } else if (view.tab === 'today') body = <Today visit={visit} dispatch={act} open={open} boing={live ? boing : undefined} />
  else if (view.tab === 'recipes') body = <Recipes visit={visit} cal={view.cal} dispatch={act} open={open} />
  else if (view.tab === 'reading') body = <Reading visit={visit} open={open} />
  else body = <MyCurl visit={visit} open={open} own={(id, on) => act({ type: 'own', id, on })} boing={live ? boing : undefined} />

  const inDetail = detail !== null
  const key = `${view.tab}|${detail ? `${detail.kind}:${'id' in detail ? detail.id : 'stamp' in detail ? detail.stamp : ''}` : ''}`
  const enter = pop === 'pop' ? 'origin-[50%_35%] animate-pop' : pop === 'fade' ? 'animate-fade-in' : ''
  const todayRoot = !inDetail && view.tab === 'today'
  const readingRoot = !inDetail && view.tab === 'reading'
  return (
    <div
      data-scheme={schemeFor({ screen: 'tabs', tab: view.tab, detail })}
      className="absolute inset-0 flex flex-col bg-page text-ink"
      data-testid="tab-page"
      data-tab={view.tab}
      data-live={live ? 'true' : 'false'}
      inert={!live}
      aria-hidden={!live}
    >
      {/* the dots are the tab roots' only (owner, 12/05 round 3): a detail is a plain page */}
      {!inDetail && <DotField className="absolute inset-0 text-dots" />}
      {detail?.kind === 'article' ? (
        // the article page is the photo from the very top, its own scroll area, with ☰ 목록 over it (ArticleDetail)
        <ArticleDetail key={key} id={detail.id} onBack={() => act({ type: 'back' })} className={enter} />
      ) : (
        <>
          {(inDetail || todayRoot) && (
            <div className="relative flex shrink-0 items-end px-[60px] pb-4" style={{ height: TOP }}>
              {inDetail ? (
                <div className="-ml-1 mb-[-15px]">
                  <Back onPress={() => act({ type: 'back' })} />
                </div>
              ) : (
                <div className="ml-3">
                  <Header />
                </div>
              )}
            </div>
          )}
          {/* The scroll area ends above the bottom nav (a margin, not padding: nothing may scroll under it). 오늘 fills
              it to the nav, all of it at a glance (Today.tsx); the others end on a little room, 읽을거리 on room for its
              last tiles to come out from under the fade into the nav. */}
          <div
            key={key}
            data-testid="tab-body"
            className={`relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-none px-[60px] ${todayRoot || readingRoot ? '' : 'pb-12'} ${enter}`}
            style={{
              marginBottom: BOTTOM_BAR,
              paddingTop: inDetail || todayRoot ? 18 : ROOT_TOP,
              paddingBottom: readingRoot ? FADE_H + 20 : undefined,
            }}
          >
            {body}
          </div>
          {readingRoot && <PageFade />}
        </>
      )}
    </div>
  )
}

/** A tab change under way: the page going out, the tab coming in, which way, and where the going page was let go. */
interface Slide {
  from: View
  to: Tab
  dir: 1 | -1
  /** px: where the page going out starts: a swipe's let-go point, or NaN for a tap (wherever it is, mid-slide too). */
  start: number
  id: number
}

/**
 * The four tabs, in the 오늘 file's language, under the bottom nav (App). Changing tab slides the pages sideways, the
 * new one pushing in from the side its tab is on in the nav (owner, 12/06 round 13; it was only a colour dissolve), and
 * a sideways swipe anywhere drags them with the finger (useTabSwipe). A mood circle on 오늘 grows over the screen and its
 * recipe pops in (BoingLayer).
 */
export function Tabs({ state, dispatch }: ScreenProps) {
  const { settings } = useContext(AppContext)
  const root = useRef<HTMLDivElement>(null)
  const els = useRef(new Map<Tab, HTMLDivElement>())
  const cur: View = { tab: state.tab, detail: state.detail, cal: state.cal }
  const [last, setLast] = useState<View>(cur)
  const [slide, setSlide] = useState<Slide | null>(null)
  const [peer, setPeer] = useState<{ tab: Tab; dir: 1 | -1 } | null>(null)
  const [boing, setBoing] = useState<Boing | null>(null)
  const [fade, setFade] = useState(false)
  const busy = useRef(false)
  const sliding = useRef(slide)
  sliding.current = slide
  // where a finger last put the pages (so a page that comes in beside them starts in its place)
  const dragAt = useRef<{ x: number; dir: 1 | -1 | null }>({ x: 0, dir: null })

  // the tab changed (the nav, or a swipe let go): slide from what the last page showed
  if (last.tab !== cur.tab) {
    setLast(cur)
    if (peer) setPeer(null)
    // (a swipe let go has set its own; a tap mid-slide carries on from where the pages are)
    if (slide?.to !== cur.tab) setSlide({ from: last, to: cur.tab, dir: slideDir(last.tab, cur.tab), start: NaN, id: ++slides })
  } else if (last.detail !== cur.detail || last.cal !== cur.cal) setLast(cur)

  const width = () => root.current?.offsetWidth ?? 1024
  const place = (el: HTMLElement | undefined, x: number | null, ms = 0) => {
    if (!el) return
    el.style.transition = ms ? `transform ${ms}ms ${EASE}` : 'none'
    el.style.transform = x === null ? '' : `translateX(${x}px)`
  }

  // a slide: both pages from where they are, the going one out to its side, the new one in
  useLayoutEffect(() => {
    if (!slide) return
    const a = els.current.get(slide.from.tab)
    const b = els.current.get(slide.to)
    const done = () => {
      place(b, null)
      setSlide(null)
    }
    if (reduced()) return done()
    const W = width()
    const start = Number.isNaN(slide.start) ? shiftOf(a) : slide.start
    place(a, start)
    place(b, start + slide.dir * W)
    b?.getBoundingClientRect() // from there
    const ms = slideMs(start / W)
    place(a, -slide.dir * W, ms)
    place(b, 0, ms)
    const t = setTimeout(done, ms + 40)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide?.id])

  // the page beside, as it comes in under a finger, starts where the finger has the pages
  useLayoutEffect(() => {
    if (peer && dragAt.current.dir === peer.dir) place(els.current.get(peer.tab), dragAt.current.x + peer.dir * width())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peer?.tab])

  const swipe = useTabSwipe({
    root,
    flip: settings.flip,
    enabled: () => !slide && !boing && !busy.current && state.detail?.kind !== 'steps' && !state.prompt && !state.homeAsk,
    tab: state.tab,
    width,
    place: (x, dir) => {
      dragAt.current = { x, dir }
      place(els.current.get(state.tab), x)
      const n = dir ? neighbour(state.tab, dir) : null
      if (n) place(els.current.get(n), x + dir! * width())
    },
    peer: setPeer,
    commit: (to, dir, start) => {
      setSlide({ from: cur, to, dir, start, id: ++slides })
      dispatch({ type: 'tab', tab: to })
    },
    springBack: (dir) => {
      busy.current = true
      const a = els.current.get(state.tab)
      const n = dir ? neighbour(state.tab, dir) : null
      const ms = reduced() ? 0 : SPRING_MS
      place(a, 0, ms)
      if (n) place(els.current.get(n), dir! * width(), ms)
      setTimeout(() => {
        busy.current = false
        if (sliding.current) return // a tap on the nav took over
        place(a, null)
        setPeer(null)
      }, ms + 30)
    },
  })

  // a mood circle, or [레시피 시작 ›]: it grows over everything, then what it opens pops in and the shape hands over to
  // it. A tab's own detail (a mood's recipe) comes in on its page (Page, pop); the steps pager lies over the tabs (App)
  // and comes in by itself (Steps.tsx, its detail's enter).
  const startBoing = (from: BoingFrom, detail: Detail) => {
    if (boing || slide || !root.current) return
    if (reduced()) {
      if (detail.kind === 'steps') dispatch({ type: 'open', detail: { ...detail, enter: 'fade' } })
      else {
        setFade(true)
        dispatch({ type: 'open', detail })
      }
      return
    }
    const r = root.current.getBoundingClientRect()
    const c = from.el.getBoundingClientRect()
    // the tabs' own px (with the display flipped, the screen's are turned round)
    const x = settings.flip ? r.right - c.right : c.left - r.left
    const y = settings.flip ? r.bottom - c.bottom : c.top - r.top
    setBoing({
      x,
      y,
      w: c.width,
      h: c.height,
      r: Math.min(from.radius, c.width / 2, c.height / 2),
      look: from.look,
      content: from.content,
      contentClass: from.contentClass,
      detail: detail.kind === 'steps' ? { ...detail, enter: 'pop' } : detail,
      phase: 'grow',
    })
  }
  useEffect(() => {
    if (!fade) return
    const t = setTimeout(() => setFade(false), 260)
    return () => clearTimeout(t)
  }, [fade])

  if (!state.visit) return null
  // the pages: the one beside under a finger first, then the one in use, then the one sliding out (an order that never
  // has to move a page, which would lose its scroll)
  const shown: { view: View; live: boolean }[] = []
  if (peer) shown.push({ view: { tab: peer.tab, detail: null, cal: CAL_CLOSED }, live: false })
  shown.push({ view: cur, live: true })
  if (slide && slide.from.tab !== cur.tab) shown.push({ view: slide.from, live: false })
  return (
    <div
      ref={root}
      data-testid="screen-tabs"
      className="absolute inset-0 overflow-hidden"
      style={{ touchAction: 'pan-y' }}
      data-sliding={slide ? 'true' : undefined}
      {...swipe}
    >
      {shown.map(({ view, live }) => (
        <div
          key={view.tab}
          ref={(el) => {
            if (el) els.current.set(view.tab, el)
            else els.current.delete(view.tab)
          }}
          className={`absolute inset-0 ${live ? 'z-[1]' : 'z-0'}`}
          data-slide={live ? 'in' : 'out'}
        >
          <Page
            view={view}
            state={state}
            dispatch={dispatch}
            live={live}
            pop={live && boing?.phase === 'pop' && boing.detail.kind !== 'steps' ? 'pop' : live && fade ? 'fade' : ''}
            boing={startBoing}
          />
        </div>
      ))}
      {boing && (
        <BoingLayer
          b={boing}
          width={root.current?.offsetWidth ?? 1024}
          height={root.current?.offsetHeight ?? 1366}
          grown={() => {
            dispatch({ type: 'open', detail: boing.detail })
            setBoing((b) => (b ? { ...b, phase: 'pop' } : b))
          }}
          done={() => setBoing(null)}
        />
      )}
    </div>
  )
}

/**
 * The 띠용 (owner, 12/06 round 13, a mood circle; round 15, [레시피 시작 ›] too): over everything, the nav and the
 * steps pager too, and taking every tap until it is done. The shape's colour is a full-screen layer clipped to the shape
 * (crisp at any size): it dips, overshoots and settles (the visible bounce), then grows until it covers the screen; its
 * words fade out early. Then, as what it opens pops in under it, it fades out, handing over to that page's own colour.
 */
function BoingLayer({ b, width, height, grown, done }: { b: Boing; width: number; height: number; grown(): void; done(): void }) {
  const disc = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const cb = useRef({ grown, done })
  cb.current = { grown, done }
  const at = (s: number) => boingShape(b, width, height, s)
  useLayoutEffect(() => {
    const el = disc.current
    if (!el || b.phase !== 'grow') return
    const g = el.animate(
      [
        { clipPath: at(1), easing: 'cubic-bezier(0.3, 0, 0.5, 1)' },
        { clipPath: at(0.9), offset: 0.14, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
        { clipPath: at(1.34), offset: 0.38, easing: 'cubic-bezier(0.4, 0, 0.4, 1)' },
        { clipPath: at(1.14), offset: 0.52, easing: 'cubic-bezier(0.55, 0, 0.85, 0.45)' },
        { clipPath: at(boingCover(b, width, height)) },
      ],
      { duration: GROW_MS, fill: 'forwards' },
    )
    words.current?.animate(
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 1, transform: 'scale(0.9)', offset: 0.14 },
        { opacity: 0, transform: 'scale(1.25)', offset: 0.34 },
        { opacity: 0, transform: 'scale(1.25)' },
      ],
      { duration: GROW_MS, fill: 'forwards' },
    )
    g.onfinish = () => cb.current.grown()
    return () => g.cancel()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useLayoutEffect(() => {
    const el = disc.current
    if (!el || b.phase !== 'pop') return
    const f = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: HANDOVER_MS, easing: 'ease-out', fill: 'forwards' })
    // the layer keeps taking taps until the pop is over
    const t = setTimeout(() => cb.current.done(), POP_MS)
    return () => {
      f.cancel()
      clearTimeout(t)
    }
  }, [b.phase])
  return (
    // z 35: over the nav and the steps pager (z 30), which pops in under it; under the popups (z 40) and the staff panel
    <div className="absolute inset-0 z-[35]" data-testid="mood-boing" data-phase={b.phase} data-to={b.detail.kind}>
      <div ref={disc} className={`absolute inset-0 ${b.look}`} style={{ clipPath: at(1) }} data-testid="boing-shape" />
      {b.phase === 'grow' && (
        <div
          ref={words}
          className={`absolute flex items-center justify-center ${b.contentClass} ${b.look.replace(/bg-\S+/, 'bg-transparent')}`}
          style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
        >
          {b.content}
        </div>
      )}
    </div>
  )
}

/**
 * A sideways swipe anywhere on the tabs goes to the tab beside (owner, 12/06 round 13): the pages follow the finger
 * 1:1, held back past the ends; let go past a quarter of the width or flicked, the slide carries on, otherwise it
 * springs back. A finger locks to its axis after 10 px (swipe.ts), so a vertical one is left to the page's own scroll
 * (touch-action pan-y), the 레시피 month's week snap included. It never starts on a slider, a sideways-scrolling area
 * or anything marked data-no-swipe; nor while a slide, a spring-back or a mood circle runs, the steps pager is open
 * (it has its own swipe) or a popup is up (the tabs are under all of them). A drag is never a tap.
 */
function useTabSwipe(o: {
  root: React.RefObject<HTMLDivElement | null>
  flip: boolean
  enabled(): boolean
  tab: Tab
  width(): number
  place(x: number, dir: 1 | -1 | null): void
  peer(p: { tab: Tab; dir: 1 | -1 } | null): void
  commit(to: Tab, dir: 1 | -1, start: number): void
  springBack(dir: 1 | -1 | null): void
}) {
  const drag = useRef<{ id: number; x: number; y: number; axis: 'x' | null; moves: { t: number; y: number }[]; off: number; dir: 1 | -1 | null } | null>(null)
  const dragged = useRef(false)
  // the page beside under the finger: put in at once, and only when it changes (a move's update left pending would
  // come back after a let-go had taken it away)
  const beside = useRef<Tab | null>(null)
  const at = (e: { clientX: number; clientY: number }) => (o.flip ? { x: -e.clientX, y: -e.clientY } : { x: e.clientX, y: e.clientY })
  const blocked = (t: EventTarget | null) => {
    let el = t instanceof Element ? t : null
    if (el?.closest('[role="slider"], [data-no-swipe], input, textarea')) return true
    for (; el && el !== o.root.current; el = el.parentElement) {
      const s = getComputedStyle(el)
      if (el.scrollWidth > el.clientWidth + 1 && /(auto|scroll)/.test(s.overflowX)) return true
    }
    return false
  }
  return {
    onPointerDown(e: React.PointerEvent) {
      dragged.current = false // (a drag the browser sent no click after must not eat this tap)
      if (!o.enabled() || drag.current || (e.pointerType === 'mouse' && e.button !== 0) || blocked(e.target)) return
      const p = at(e)
      drag.current = { id: e.pointerId, x: p.x, y: p.y, axis: null, moves: [{ t: e.timeStamp, y: p.x }], off: 0, dir: null }
      beside.current = null
    },
    onPointerMove(e: React.PointerEvent) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      const p = at(e)
      const mx = p.x - d.x
      if (!d.axis) {
        const axis = lockAxis(mx, p.y - d.y)
        if (!axis) return
        if (axis === 'y') {
          drag.current = null // the page's own scroll
          return
        }
        d.axis = 'x'
        dragged.current = true
        o.root.current?.setPointerCapture?.(e.pointerId)
      }
      d.moves.push({ t: e.timeStamp, y: p.x })
      const dir = swipeDir(mx)
      const n = neighbour(o.tab, dir)
      d.off = dragOffset(mx, n !== null)
      d.dir = n ? dir : null
      if (beside.current !== n) {
        beside.current = n
        flushSync(() => o.peer(n ? { tab: n, dir } : null))
      }
      o.place(d.off, d.dir)
    },
    onPointerUp(e: React.PointerEvent) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      drag.current = null
      if (d.axis !== 'x') return
      const mx = at(e).x - d.x
      const dir = swipeDir(mx)
      const n = neighbour(o.tab, dir)
      const speed = releaseSpeed(d.moves, e.timeStamp)
      if (e.type === 'pointerup' && n && swipeCommits(mx, o.width(), speed, true)) o.commit(n, dir, d.off)
      else o.springBack(d.dir)
    },
    onPointerCancel(e: React.PointerEvent) {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      drag.current = null
      if (d.axis === 'x') o.springBack(d.dir)
    },
    // the tap that ends a drag is not a tap
    onClickCapture(e: React.MouseEvent) {
      if (!dragged.current) return
      dragged.current = false
      e.stopPropagation()
      e.preventDefault()
    },
  }
}
