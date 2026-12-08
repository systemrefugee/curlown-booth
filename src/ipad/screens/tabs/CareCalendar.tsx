import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Slash, Styrene } from '../../art/Styrene.tsx'
import { Word } from '../../art/Word.tsx'
import type { WordId } from '../../art/words.generated.ts'
import { CARE, CARES, careDays, RANGE_FROM, RANGE_TO, WEEK_MONTH, type Care, type MonthDay, type RangeDay } from './logic.ts'

/** The care colours, as in the 오늘 file's legend: wash pink, refresh periwinkle, deep lavender. */
export const CARE_BG = { pink: 'bg-pink', periwinkle: 'bg-periwinkle', lavender: 'bg-lavender' } as const
const DAY_IDS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
/** A care dot, and the selected day's (round 7: the selection is a bigger dot and a bolder date, no box). */
const DOT = 24
const DOT_ON = 32
/**
 * The 레시피 month (owner, 12/06 round 9): rows of ROW px, GAP apart, SHOWN of them in view; it unfolds in UNFOLD_MS.
 * PITCH is one week's scroll.
 */
const ROW = 88
const GAP = 6
const PITCH = ROW + GAP
const SHOWN = 4
const OPEN_H = SHOWN * ROW + (SHOWN - 1) * GAP
const UNFOLD_MS = 360
/**
 * While the month scrolls, its rows dissolve toward the window's edges (owner, 12/06 round 11): the rows themselves
 * fade to transparent over FADE px (a mask, so whatever the page's colour shows through), fading in and out over
 * FADE_MS. At rest on a week there is no fade at all. A scroll has settled once no scroll came for SETTLE_MS and the
 * window sits on a week.
 */
const FADE = 40
const FADE_MS = 180
const SETTLE_MS = 120

/** A care day's dot, with a tick once the care is done (the days the 케어 수첩 has a sticker on). */
function Dot({ d, on }: { d: MonthDay; on: boolean }) {
  const size = on && d.care ? DOT_ON : DOT
  return (
    // the dot's box stays DOT tall, so a bigger dot grows around its centre and nothing under it moves
    <span className="relative mt-[19px] flex shrink-0 items-center justify-center" style={{ width: DOT_ON, height: DOT }}>
      <span
        className={`relative block shrink-0 rounded-full transition-[width,height] duration-200 ease-out motion-reduce:transition-none ${d.care ? CARE_BG[CARE[d.care].color] : ''}`}
        style={{ width: size, height: size }}
        data-dot={d.care ? size : undefined}
      >
        {d.state === 'done' && (
          <svg viewBox="0 0 24 24" className="absolute inset-0 h-full w-full text-burgundy" aria-hidden="true" focusable="false">
            <path d="M6.8 12.6l3.4 3.3 7-7.2" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </span>
  )
}

/** A bolder date: the Styrene outline gets a stroke of its own colour (the trial font's outlines come in one weight). */
const BOLD = '[&_path]:[paint-order:stroke] [&_path]:[stroke-linejoin:round] [&_path]:[stroke-width:0.07] [&_path]:[stroke:currentColor]'

/**
 * The date, underlined on today (as the 오늘 sentence underlines today's date). The selected date is drawn bolder, but
 * never today: today is only ever underlined (owner, 12/06 round 12); selected, it has just the bigger dot.
 *
 * A month's 1st reads 11/1, 12/1, 1/1 (round 12; it was a small 1월 beside the 1): `month` writes it in Styrene digits
 * with the drawn slash (the Steps pager's), the whole group centred in the cell and on the row's baseline; today's
 * underline then spans the group. `other` (a date outside today's month) is the lighter solid colour (ipad.css,
 * --color-date-other).
 */
export function DateNum({
  date,
  month,
  today,
  on = false,
  other = false,
  className = 'text-week',
}: {
  date: number
  month?: number
  today: boolean
  on?: boolean
  other?: boolean
  className?: string
}) {
  return (
    <span className={`relative block ${other ? 'text-date-other' : ''} ${on && !today ? BOLD : ''} ${className}`} data-other={other || undefined} data-bold={(on && !today) || undefined}>
      {month ? (
        <span className="flex items-end" role="img" aria-label={`${month}/${date}`} data-testid="month-first">
          <Styrene text={String(month)} block />
          <Slash />
          <Styrene text={String(date)} block />
        </span>
      ) : (
        <Styrene text={String(date)} block />
      )}
      {today && (
        <span className={`absolute -bottom-[9px] block h-[2.5px] bg-current ${month ? 'inset-x-0' : 'left-1/2 w-[30px] -translate-x-1/2'}`} data-testid="today-mark" />
      )}
    </span>
  )
}

/**
 * Two things in one place that swap (owner, 12/05 rounds 8–9), staggered so they never show at once: the one leaving
 * rises 14 px and dissolves, the one coming starts 150 ms later and rises from 14 px below as it fades in (ipad.css,
 * head-in/out), clipped to their box so nothing touches the line above. Nothing moves when it first shows (coming
 * back to the tab), and nothing with reduced motion.
 */
function Swap({ second, a, b, testid }: { second: boolean; a: ReactNode; b: ReactNode; testid?: string }) {
  const first = useRef(second)
  const moved = useRef(false)
  if (second !== first.current) moved.current = true
  const layer = (show: boolean) =>
    `[grid-area:1/1] ${show ? 'opacity-100' : 'opacity-0'} ${moved.current ? (show ? 'animate-head-in' : 'animate-head-out') : ''} motion-reduce:animate-none`
  return (
    <span className="grid overflow-hidden" data-testid={testid}>
      <span className={layer(!second)} aria-hidden={second}>
        {a}
      </span>
      <span className={layer(second)} aria-hidden={!second}>
        {b}
      </span>
    </span>
  )
}

/** The section title, as parts.tsx's H, with THIS WEEK / THIS MONTH (and their sublines) swapping in place. */
function CalHead({ month, sub, right }: { month: boolean; sub: ReactNode; right?: ReactNode }) {
  const word = (id: WordId) => <Word id={id} block className="text-headline" />
  return (
    <div className="mt-section mb-[25px] flex items-end justify-between first:mt-0">
      <h2 className="flex flex-col" data-testid="cal-head" data-month={month || undefined}>
        <Swap second={month} a={word('this-week')} b={word('this-month')} testid="cal-head-en" />
        <span className="mt-[18px] text-sub font-medium leading-none">
          <Swap second={month} a="이번 주 헤어 스케줄" b={sub} testid="cal-head-ko" />
        </span>
      </h2>
      {right}
    </div>
  )
}

/**
 * The care calendar (owner, 12/05 rounds 6–9), one component for 오늘's THIS WEEK and the 레시피 tab's week and month,
 * drawn from logic.ts's careDays (December is careMonth's), so they agree with each other and with 내 컬's 케어 수첩. The
 * week is THIS WEEK, the Monday-to-Sunday week with today in it (today follows the device's date, round 9), under one
 * row of weekday names. A day with a care has its colour's dot,
 * ticked once done; today's date is underlined (never bolder); the selected day (레시피) has a bigger dot and a bolder
 * date, no box. Another month's dates are lighter, and a month's 1st reads M/1 (round 12).
 * `onDay` makes days buttons: on 오늘 only the care days (they open their recipe), on 레시피 every day (it opens the
 * day's panel, under the grid). The legend opens a care's recipe. Days are told apart by `ord` (logic.ts, ordOf), which
 * is the date in December. A December day's testid is its date (day-8, cal-8); another month's has the month too (cal-1-12).
 *
 * `scroller` (레시피, round 9): the month unfolds down from this week to four weeks, and scrolls a week at a time
 * through November to January (WeekScroller); the subline names the month mostly in view.
 */
export function CareCalendar({
  today,
  month = false,
  scroller = false,
  selected = null,
  tappable,
  onDay,
  onCare,
  right,
  panel,
  prefix,
  className = '',
}: {
  today: number
  month?: boolean
  scroller?: boolean
  /** the selected day's ord */
  selected?: number | null
  /** which days are buttons */
  tappable: 'care' | 'all'
  onDay(d: RangeDay): void
  onCare(c: Care): void
  right?: ReactNode
  /** under the grid, above the legend: the 레시피 tab's day panel */
  panel?: ReactNode
  /** the testid prefix of the days: day- on 오늘, cal- on 레시피 */
  prefix: 'day' | 'cal'
  className?: string
}) {
  const all = careDays(RANGE_FROM, RANGE_TO, today)
  const weekRow = all.find((d) => d.ord === today)!.row
  const weeks = Array.from({ length: all[all.length - 1].row + 1 }, (_, r) => all.filter((d) => d.row === r))
  const selRow = selected === null ? null : (all.find((d) => d.ord === selected)?.row ?? null)
  const [view, setView] = useState(() => all.find((d) => d.ord === today)!.month)
  // today's month: its dates in the burgundy, the others' lighter (owner, 12/06 round 12), in the month and in a week
  // that runs into the next month
  const thisMonth = all.find((d) => d.ord === today)!.month

  const cell = (d: RangeDay) => {
    const on = selected === d.ord
    const body = (
      <>
        <DateNum date={d.date} month={d.date === 1 ? d.month : undefined} today={d.today} on={on} other={d.month !== thisMonth} />
        <Dot d={d} on={on} />
      </>
    )
    const data = {
      'data-testid': d.month === WEEK_MONTH ? `${prefix}-${d.date}` : `${prefix}-${d.month}-${d.date}`,
      'data-m': d.month,
      'data-d': d.date,
      'data-care': d.care ?? '',
      'data-state': d.state ?? '',
      'data-today': d.today || undefined,
      'data-selected': on || undefined,
    }
    const look = 'flex h-[88px] w-[84px] flex-col items-center justify-self-center py-[14px]'
    return d.care || tappable === 'all' ? (
      <button
        key={d.ord}
        type="button"
        className={`${look} active:opacity-60`}
        style={{ gridColumnStart: d.col + 1 }}
        onClick={() => onDay(d)}
        aria-label={`${d.month}월 ${d.date}일 ${d.ko}요일${d.care ? ` ${CARE[d.care].label}` : ''}${d.today ? ', 오늘' : ''}`}
        aria-pressed={tappable === 'all' ? on : undefined}
        {...data}
      >
        {body}
      </button>
    ) : (
      <div key={d.ord} className={look} style={{ gridColumnStart: d.col + 1 }} {...data}>
        {body}
      </div>
    )
  }
  return (
    <section className={className} data-testid={`${prefix}-calendar`} data-month={month || undefined}>
      <CalHead month={month} sub={`${view}월 헤어 스케줄`} right={right} />
      {/* The file covers the dots behind the week with the page colour; so do we (the month and the panel too). */}
      <div className="-mx-[60px] bg-page px-[60px] pb-2 pt-[5px]" data-testid={prefix === 'day' ? 'week' : 'cal'}>
        <div className="grid grid-cols-7">
          {DAY_IDS.map((id) => (
            <Word key={id} id={id} block className="justify-self-center text-week" />
          ))}
        </div>
        {/* the date sits 26 px under the weekday names, as in the file; the row's 14 px under the dots overlaps what follows */}
        <div className="-mb-[14px] mt-[12px]">
          {scroller ? (
            <WeekScroller month={month} weekRow={weekRow} startRow={month && selRow !== null ? selRow : weekRow} weeks={weeks} onView={setView} prefix={prefix}>
              {(live) =>
                weeks.map((w, r) => (
                  <div key={r} className="grid w-full shrink-0 snap-start grid-cols-7" style={{ height: ROW }} data-row={r} inert={!live(r)} aria-hidden={!live(r)}>
                    {w.map(cell)}
                  </div>
                ))
              }
            </WeekScroller>
          ) : (
            <div className="grid w-full grid-cols-7" data-row={weekRow}>
              {weeks[weekRow].map(cell)}
            </div>
          )}
        </div>
        {panel}
        {/* What the colours mean (owner: the week's marks were unclear). Each opens its care, like its day. */}
        <div className="mt-[2px] flex justify-center gap-10" data-testid={prefix === 'day' ? 'care-legend' : 'cal-legend'}>
          {CARES.map((c) => (
            <button
              key={c}
              type="button"
              className="flex min-h-[88px] items-center gap-3 px-2 active:opacity-60"
              onClick={() => onCare(c)}
              data-testid={`${prefix === 'day' ? 'care' : 'cal-care'}-${c}`}
            >
              <span className={`block h-[22px] w-[22px] rounded-full ${CARE_BG[CARE[c].color]}`} />
              <span className="text-sub font-medium leading-none">{CARE[c].label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Whether the visitor asked for less motion. */
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The 레시피 month (owner, 12/06 round 9). In the week it is one row, THIS WEEK. 이번 달 보기 unfolds it downward to
 * four rows (UNFOLD_MS, ease-out): this week stays where it is as the first row and the three weeks after it open
 * under it, so whatever is below moves down with the height, smoothly. Then only these rows scroll, up and down
 * (native scrolling, so the flipped display needs nothing), snapping a week at a time, through November to January;
 * a page-coloured fade at the top and bottom says there is more that way. `onView` gets the month mostly in view, for
 * the subline. 이번 주만 보기 scrolls back to this week first, then folds up to it. Reduced motion: no unfolding, no
 * smooth scroll.
 */
function WeekScroller({
  month,
  weekRow,
  startRow,
  weeks,
  onView,
  prefix,
  children,
}: {
  month: boolean
  weekRow: number
  startRow: number
  weeks: RangeDay[][]
  onView(m: number): void
  prefix: string
  children(live: (r: number) => boolean): ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(month)
  const [ready, setReady] = useState(false)
  const [edge, setEdge] = useState({ up: false, down: false })
  // moving: the rows are scrolling (the fade is on); masked: the mask is on (it stays while the fade goes out)
  const [moving, setMoving] = useState(false)
  const [masked, setMasked] = useState(false)
  const settleTimer = useRef(0)
  const unmaskTimer = useRef(0)
  const max = () => weeks.length * PITCH - GAP - OPEN_H
  const look = () => {
    const el = box.current
    if (!el) return
    const top = el.scrollTop
    const up = top > 1
    const down = top < max() - 1
    setEdge((e) => (e.up === up && e.down === down ? e : { up, down }))
    // the month most of the four rows in view are in
    const first = Math.round(top / PITCH)
    const count = new Map<number, number>()
    for (const w of weeks.slice(first, first + SHOWN)) for (const d of w) count.set(d.month, (count.get(d.month) ?? 0) + 1)
    let best = WEEK_MONTH
    for (const [m, n] of count) if (n > (count.get(best) ?? 0)) best = m
    onView(best)
  }
  // where it starts: this week, or the open day's week when the month comes back open
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.scrollTop = Math.min(startRow * PITCH, max())
    look()
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    const el = box.current
    if (!el) return
    if (month) {
      setOpen(true)
      return
    }
    // back to the week: scroll to this week, then fold up to it
    const target = weekRow * PITCH
    if (reduced() || Math.abs(el.scrollTop - target) < 1) {
      el.scrollTop = target
      setOpen(false)
      look()
      return
    }
    el.scrollTo({ top: target, behavior: 'smooth' })
    const start = performance.now()
    let raf = 0
    const wait = () => {
      if (Math.abs(el.scrollTop - target) < 1 || performance.now() - start > 700) {
        el.scrollTop = target
        setOpen(false)
        look()
      } else raf = requestAnimationFrame(wait)
    }
    raf = requestAnimationFrame(wait)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, weekRow])
  const scrolling = open && month
  // the fade: on while the rows move, at the edges with more rows beyond; off again once they rest on a week
  const settle = () => {
    clearTimeout(settleTimer.current)
    const el = box.current
    if (!el) return
    const top = el.scrollTop
    if (Math.abs(top - Math.round(top / PITCH) * PITCH) >= 1 && Math.abs(top - max()) >= 1) {
      settleTimer.current = window.setTimeout(settle, SETTLE_MS) // still between weeks (a finger holding it there)
      return
    }
    setMoving(false)
    clearTimeout(unmaskTimer.current)
    unmaskTimer.current = window.setTimeout(() => setMasked(false), reduced() ? 0 : FADE_MS + 40)
  }
  const onScroll = () => {
    look()
    if (!scrolling || !ready) return // the scroll that places it, and the way back to the week, don't fade
    clearTimeout(unmaskTimer.current)
    setMoving(true)
    setMasked(true)
    clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(settle, SETTLE_MS)
  }
  useEffect(() => {
    if (scrolling) return
    clearTimeout(settleTimer.current)
    clearTimeout(unmaskTimer.current)
    setMoving(false)
    setMasked(false)
  }, [scrolling])
  useEffect(
    () => () => {
      clearTimeout(settleTimer.current)
      clearTimeout(unmaskTimer.current)
    },
    [],
  )
  const fading = masked && scrolling
  const mask = 'linear-gradient(to bottom, transparent 0, #000 var(--fade-top), #000 calc(100% - var(--fade-bottom)), transparent 100%)'
  const style = {
    height: open ? OPEN_H : ROW,
    touchAction: 'pan-y',
    transition: ready && !reduced() ? `height ${UNFOLD_MS}ms ease-out, --fade-top ${FADE_MS}ms ease, --fade-bottom ${FADE_MS}ms ease` : 'none',
    // the lengths are registered (ipad.css, @property), so they animate; at rest there is no mask at all
    '--fade-top': `${fading && moving && edge.up ? FADE : 0}px`,
    '--fade-bottom': `${fading && moving && edge.down ? FADE : 0}px`,
    maskImage: fading ? mask : 'none',
    WebkitMaskImage: fading ? mask : 'none',
  } as React.CSSProperties
  return (
    <div className="relative">
      <div
        ref={box}
        className={`overscroll-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${scrolling ? 'snap-y snap-mandatory overflow-y-auto' : 'overflow-y-hidden'}`}
        style={style}
        onScroll={onScroll}
        onScrollEnd={settle}
        data-testid={`${prefix}-window`}
        data-open={open ? 'true' : 'false'}
        data-fade={!fading ? 'none' : moving ? 'on' : 'off'}
      >
        <div className="flex flex-col" style={{ gap: GAP }}>
          {children((r) => open || r === weekRow)}
        </div>
      </div>
    </div>
  )
}

/**
 * A part that opens and closes with a height transition (none with reduced motion, and none when it first appears, so
 * coming back to a tab doesn't replay it). While it closes it keeps showing what it showed; closed, it is inert, so
 * nothing in it can be tapped or focused.
 */
export function Reveal({ open, children, ms = 300, 'data-testid': testid }: { open: boolean; children: ReactNode; ms?: number; 'data-testid'?: string }) {
  const inner = useRef<HTMLDivElement>(null)
  const [h, setH] = useState(0)
  const [ready, setReady] = useState(false)
  const last = useRef<ReactNode>(children)
  if (open) last.current = children
  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    const measure = () => setH(el.offsetHeight)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div
      className={`overflow-hidden transition-[height] ${ready ? 'ease-out motion-reduce:transition-none' : 'transition-none'}`}
      style={{ height: open ? h : 0, transitionDuration: `${ms}ms` }}
      inert={!open}
      aria-hidden={!open}
      data-testid={testid}
      data-open={open}
    >
      <div ref={inner}>{last.current}</div>
    </div>
  )
}
