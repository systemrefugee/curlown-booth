import { useState, type ReactNode } from 'react'
import { Styrene } from '../../art/Styrene.tsx'
import { FIRST_RECORD, NOT_YET, STAMP_MAP, STAMP_PLANS, stampKey, stampTrack } from '../../content/stampDetail.ts'
import { STAMP_QUESTIONS, type StampOption } from '../../content/stamps.ts'
import type { StampKind, Visit } from '../../state.ts'
import { Squircle } from '../../ui/Squircle.tsx'
import { StampDisc } from '../../ui/StampDisc.tsx'
import { dayOf, sampleToday } from './logic.ts'

/** The header's stamp, the diagram's circles, and the track's. */
const HEAD = 120
const NODE = 64
const TRACK = 64
/** "지금 여기" over the visitor's circle: the chip and its point, and the gap to the circle. */
const PIN = 38

/** A card's small bold name, with `right` at the other end of its line. */
function Label({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-6">
      <h3 className="text-caption font-semibold leading-none">{children}</h3>
      {right}
    </div>
  )
}

/** A card on 내 컬's periwinkle page: light lemon, burgundy (scheme a). */
function Card({ children, testid }: { children: ReactNode; testid: string }) {
  return (
    <Squircle className="pad-row bg-obj text-on-obj [--lead-top:5px] [--lead-bottom:6px]" data-testid={testid}>
      {children}
    </Squircle>
  )
}

/** "지금 여기", on the option the visitor is on: a chip pointing down at its circle, or (`inline`) beside its name. */
function Here({ inline }: { inline?: boolean }) {
  return (
    <span className={`flex shrink-0 flex-col items-center ${inline ? '' : 'h-[38px]'}`} data-testid="stamp-here">
      <span className="rounded-full bg-burgundy px-3 py-[6px] text-[18px] font-semibold leading-none text-cream">지금 여기</span>
      {!inline && (
        <svg width={14} height={7} viewBox="0 0 14 7" className="-mt-px text-burgundy" aria-hidden>
          <path d="M0 0 L7 7 L14 0 Z" fill="currentColor" />
        </svg>
      )}
    </span>
  )
}

/**
 * One option on the diagram: its circle and its name (and, at a line's ends, what that end means). The visitor's is
 * filled in its colour under 지금 여기; the others are in the light ink. With `pick` (nothing stamped yet) every option
 * is a button in the page's ink, its circle filled in its letter's colour (round 17, as on the label's floating
 * letters), with the sticker's words under its name.
 */
function Node({
  o,
  name,
  sub,
  here,
  pinned,
  combo,
  pick,
  across,
}: {
  o: StampOption
  name: string
  sub?: string
  here: boolean
  /** the line's room for 지금 여기 over the circles */
  pinned?: boolean
  combo: number
  pick?: (letter: string) => void
  /** the circle beside its words (the BALANCE map), not over them; 지금 여기 then follows the name */
  across?: boolean
}) {
  const ink = pick || here ? 'text-burgundy' : 'text-date-other'
  const disc = (
    <StampDisc letter={o.letter} combo={combo} size={NODE} tone={here || pick ? 'filled' : 'outline'} className={here || pick ? '' : 'bg-obj'} />
  )
  const words = (
    <span className={`flex min-w-0 flex-col gap-2 ${across ? 'items-start text-left' : 'mt-3 items-center text-center'}`}>
      <span className="flex items-center gap-3">
        <span className={`text-body leading-tight ${here || pick ? 'font-semibold' : ''}`}>{name}</span>
        {here && across && <Here inline />}
      </span>
      {sub && <span className="text-caption leading-snug">{sub}</span>}
      {pick && <span className="text-caption leading-snug">{o.desc}</span>}
    </span>
  )
  const inner = across ? (
    <>
      {disc}
      {words}
    </>
  ) : (
    <>
      {pinned && <span className="flex h-[38px] items-start">{here && <Here />}</span>}
      {disc}
      {words}
    </>
  )
  const cls = `relative flex ${across ? 'flex-row items-center gap-4' : 'flex-col items-center'} ${ink}`
  return pick ? (
    <button type="button" className={`${cls} min-h-[88px] rounded-[24px] active:opacity-60`} onClick={() => pick(o.letter)} data-testid={`stamp-pick-${o.letter}`}>
      {inner}
    </button>
  ) : (
    <div className={cls} data-testid={`stamp-node-${o.letter}`} data-here={here ? 'true' : undefined}>
      {inner}
    </div>
  )
}

/**
 * 어디쯤: every option of the stamp, where it sits. BALANCE is a map, 수분 across and 단백질 down; POROSITY a line
 * from L to H, what each end means under it; HEALTH the way from processed hair to natural hair. With `label`, its
 * name takes the map's empty corner, or the line's top row beside 지금 여기.
 */
function Where({
  kind,
  letter,
  combo,
  letterCombos,
  pick,
  label,
}: {
  kind: StampKind
  letter: string | null
  combo: number
  /** each letter's own colour (round 17), for the options to choose from */
  letterCombos: Record<string, number>
  pick?: (letter: string) => void
  label?: string
}) {
  const q = STAMP_QUESTIONS[kind]
  const opt = (l: string) => q.options.find((o) => o.letter === l)!
  if (kind === 'BAL') {
    const m = STAMP_MAP.BAL
    return (
      <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-x-8 gap-y-5" data-testid="stamp-map" data-map="BAL">
        <h3 className="text-caption font-semibold leading-none">{label}</h3>
        {m.cols.map((c) => (
          <span key={c} className="text-caption font-semibold leading-none">
            {c}
          </span>
        ))}
        {m.rows.map((r, i) => [
          <span key={r} className="text-caption font-semibold">
            {r}
          </span>,
          ...m.cells[i].map((l) => <Node key={l} o={opt(l)} name={opt(l).ko} here={l === letter} combo={pick ? letterCombos[l] : combo} pick={pick} across />),
        ])}
      </div>
    )
  }
  const order = kind === 'POR' ? STAMP_MAP.POR.order : STAMP_MAP.HP.order
  const name = (l: string) => (kind === 'HP' ? STAMP_MAP.HP.names[l] : opt(l).ko)
  const sub = (i: number) => (kind === 'POR' && i !== 1 ? STAMP_MAP.POR.ends[i ? 1 : 0] : undefined)
  const n = order.length
  const pinned = !pick
  return (
    <div className="relative" data-testid="stamp-map" data-map={kind}>
      {label && (
        <h3 className="absolute left-0 top-0 text-caption font-semibold leading-none" style={{ top: 4 }}>
          {label}
        </h3>
      )}
      <div className="relative grid items-start" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {/* the line through the circles' centres, from the first to the last */}
        <span
          className="absolute h-[3px] bg-date-other"
          style={{ top: (pinned ? PIN : 0) + NODE / 2 - 1.5, left: `${50 / n}%`, right: `${50 / n}%` }}
          aria-hidden
        />
        {order.map((l, i) => (
          <Node key={l} o={opt(l)} name={name(l)} sub={sub(i)} here={l === letter} pinned={pinned} combo={pick ? letterCombos[l] : combo} pick={pick} />
        ))}
      </div>
    </div>
  )
}

/**
 * 내 기록 → 다음 목표: no past records in a demo, so the track starts today: today's stamp, filled, with the date the
 * app is on; the next diagnoses, 4 weeks apart, as empty stamps (the 케어 수첩's days to come); the goal's letter in the
 * light ink. A goal that keeps today's stamp ends on 4주 뒤, 유지.
 */
function Track({ kind, letter, combo }: { kind: StampKind; letter: string; combo: number }) {
  const t = stampTrack(kind, letter)
  const d = dayOf(sampleToday(new Date()))
  const stops: { key: string; disc: ReactNode; label: string; sub?: string }[] = [
    { key: 'today', disc: <StampDisc letter={letter} combo={combo} size={TRACK} tone="filled" />, label: '오늘', sub: `${d.month}월 ${d.date}일` },
    ...t.checkpoints.map((c, i) =>
      t.keep
        ? { key: c, disc: <StampDisc letter={letter} combo={combo} size={TRACK} tone="outline" className="text-date-other" />, label: c, sub: '유지' }
        : { key: c, disc: <StampDisc letter={null} combo={combo} size={TRACK} tone="empty" className="text-burgundy" />, label: c, sub: i === 0 ? '다음 진단' : undefined },
    ),
  ]
  if (!t.keep) stops.push({ key: 'goal', disc: <StampDisc letter={t.goal} combo={combo} size={TRACK} tone="outline" className="text-date-other" />, label: '목표' })
  return (
    <div className="flex items-start" data-testid="stamp-track" data-goal={t.goal} data-checkpoints={t.checkpoints.length} data-keep={t.keep ? 'true' : undefined}>
      {stops.map((s, i) => (
        <div key={s.key} className={`flex items-start ${i ? 'flex-1' : ''}`}>
          {i > 0 && (
            // the way between two stops: a dotted line in the light ink
            <span className="mx-3 h-0 flex-1 border-t-[3px] border-dotted border-date-other" style={{ marginTop: TRACK / 2 - 1.5 }} aria-hidden />
          )}
          <div className="flex w-[110px] flex-col items-center gap-2 text-center" data-testid={`track-${s.key}`}>
            {s.disc}
            <span className="text-caption font-semibold leading-tight">{s.label}</span>
            {s.sub && <span className="text-[18px] leading-none">{s.sub}</span>}
          </div>
        </div>
      ))}
    </div>
  )
}

/** The page's top: the stamp, BALANCE / POROSITY / HEALTH over its name, and a line under it. */
function Head({ disc, title, children }: { disc: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-8" data-testid="stamp-head">
      {disc}
      <div className="flex min-w-0 flex-col gap-3">
        <span className="text-caption leading-none">
          <Styrene text={title} />
        </span>
        {children}
      </div>
    </div>
  )
}

/**
 * A stamp's page (owner, 12/06 round 16), opened from its circle on the 내 컬 card: the stamp, its name and the
 * sticker's words; 내 상태, what it means; 어디쯤, where it sits among the stamp's options; 내 기록 → 다음 목표, the plan
 * from today. A stamp not chosen on the label asks its question here, its options on the same diagram: a tap chooses
 * it (state.ts, stamp) and the page fills in. Everything fits above the nav at 1024 x 1366, no scrolling.
 */
export function StampDetail({ kind, visit, onPick }: { kind: StampKind; visit: Visit; onPick(letter: string): void }) {
  const q = STAMP_QUESTIONS[kind]
  const letter = visit.stamps[kind] ?? null
  const combo = visit.combos[kind]
  const o = letter ? q.options.find((x) => x.letter === letter) : undefined
  const [picked, setPicked] = useState(false)
  if (!o) {
    return (
      <div className="flex flex-col gap-object break-keep" data-testid="stamp-page" data-stamp={kind} data-letter="">
        <Head disc={<StampDisc letter={null} combo={combo} size={HEAD} tone="empty" className="text-burgundy" />} title={q.title}>
          <span className="text-heading font-semibold leading-snug">{q.question}</span>
          <span className="text-body leading-none" data-testid="stamp-not-yet">
            {NOT_YET}
          </span>
        </Head>
        <Card testid="stamp-where">
          <Where
            kind={kind}
            letter={null}
            combo={combo}
            letterCombos={visit.letterCombos[kind]}
            pick={(l) => {
              setPicked(true)
              onPick(l)
            }}
          />
        </Card>
      </div>
    )
  }
  const plan = STAMP_PLANS[stampKey(kind, o.letter)]
  return (
    <div className={`flex flex-col gap-object break-keep ${picked ? 'animate-fade-in' : ''}`} data-testid="stamp-page" data-stamp={kind} data-letter={o.letter}>
      <Head disc={<StampDisc letter={o.letter} combo={combo} size={HEAD} tone="filled" />} title={q.title}>
        {o.ko ? (
          <span className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
            <span className="text-title font-semibold leading-none" data-testid="stamp-name">
              {o.ko}
            </span>
            <span className="text-caption">
              <Styrene text={o.en} />
            </span>
          </span>
        ) : (
          <span className="text-title leading-none" data-testid="stamp-name">
            <Styrene text={o.en} />
          </span>
        )}
        <span className="text-heading font-semibold leading-snug" data-testid="stamp-desc">
          {o.desc}
        </span>
      </Head>
      <Card testid="stamp-state">
        <Label>내 상태</Label>
        <p className="text-body leading-normal" data-testid="stamp-about">
          {plan.about}
        </p>
      </Card>
      <Card testid="stamp-where">
        <Where kind={kind} letter={o.letter} combo={combo} letterCombos={visit.letterCombos[kind]} label="어디쯤" />
      </Card>
      <Card testid="stamp-plan">
        <Label
          right={
            <span className="text-caption leading-none" data-testid="stamp-first">
              {FIRST_RECORD}
            </span>
          }
        >
          내 기록 → 다음 목표
        </Label>
        <Track kind={kind} letter={o.letter} combo={combo} />
        <p className="mt-5 text-heading font-semibold leading-snug" data-testid="stamp-goal">
          목표 · {plan.goal}
        </p>
        <ul className="mt-2 flex flex-col" data-testid="stamp-how">
          {plan.how.map((h) => (
            <li key={h} className="flex items-baseline gap-3 text-body leading-snug">
              <span aria-hidden>·</span>
              {h}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
