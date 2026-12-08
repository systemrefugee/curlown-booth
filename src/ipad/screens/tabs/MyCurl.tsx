import { useId } from 'react'
import { describe } from '../../../booth/result.ts'
import { Pattern, Silhouette } from '../../art/Art.tsx'
import { Styrene, Triad } from '../../art/Styrene.tsx'
import { Word } from '../../art/Word.tsx'
import { PRODUCTS } from '../../content/products.ts'
import type { Detail, StampKind, Visit } from '../../state.ts'
import { STAMP_COMBOS } from '../../ui/CircleButton.tsx'
import { CheckMark, OwnToggleCompact } from '../../ui/Own.tsx'
import { ProductCard } from '../../ui/ProductCard.tsx'
import { Squircle } from '../../ui/Squircle.tsx'
import { CARE, careBook, myShelf, sampleToday, stampCircles, type BookMark } from './logic.ts'
import { CARE_BG, DateNum } from './CareCalendar.tsx'
import { H } from './parts.tsx'
import type { BoingFrom } from './Tabs.tsx'

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

const SIZE = 150

/**
 * One stamp: a plain filled circle in the visit's combo for it, the same colours as on the label (state.ts,
 * Visit.combos; owner, 12/05 round 5), its letter in the combo's text colour (Styrene outlines); or an empty dotted one.
 * A button (owner, 12/06 round 16): it opens the stamp's page (StampDetail.tsx), growing over the screen in its combo's
 * colour first, as 오늘's mood circles do (Tabs.tsx, BoingLayer); an empty one opens it too, to choose the stamp there.
 */
function StampCircle({ letter, combo, title, onPress }: { letter: string | null; combo: number; title: string; onPress(el: HTMLElement): void }) {
  const c = SIZE / 2
  return (
    <button
      type="button"
      aria-label={`${title} ${letter ?? '비어 있음'}`}
      className={`relative flex items-center justify-center rounded-full ${letter ? STAMP_COMBOS[combo] : ''} active:opacity-80`}
      style={{ width: SIZE, height: SIZE }}
      onClick={(e) => onPress(e.currentTarget)}
      data-testid="stamp-circle"
    >
      {!letter && (
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0" aria-hidden>
          <circle cx={c} cy={c} r={c - 3} fill="none" stroke="var(--color-burgundy)" strokeWidth={3} strokeDasharray="2 12" strokeLinecap="round" />
        </svg>
      )}
      {letter && <StampLetter letter={letter} />}
    </button>
  )
}

const StampLetter = ({ letter }: { letter: string }) => (
  <span className="relative" style={{ fontSize: 54 }}>
    <Styrene text={letter} block />
  </span>
)

/** Every mark's size: a sticker's longest side, today's colour circle, a planned dotted circle (owner, 12/05 round 4). */
const MARK = 56

/**
 * A sticker as it sits on the page, tilted a little: a MARK circle in its care's colour, plain or filled with a pattern
 * of that colour (logic.ts, STICKER_LOOKS; owner, 12/05 round 6: circles only, no symbol or icon stickers).
 */
function Sticker({ mark }: { mark: Extract<BookMark, { kind: 'sticker' }> }) {
  return (
    <span
      className={`relative block overflow-hidden rounded-full ${CARE_BG[CARE[mark.care].color]}`}
      style={{ width: MARK, height: MARK, transform: `rotate(${mark.tilt}deg)` }}
      data-testid="sticker"
      data-pattern={mark.pattern ?? ''}
    >
      {mark.pattern !== null && <Pattern index={mark.pattern} className="absolute inset-0 h-full w-full" />}
    </span>
  )
}

/**
 * 케어 수첩 (owner, 12/05 round 3): the month with today in it (December, or January; round 9) as a dotted notebook
 * page, under its own heading with the month's name, drawn from the same care as the 오늘 and
 * 레시피 calendars (round 6). Done care days carry a sticker in their care's colour, today's care is its colour (its
 * date underlined, round 7), the care days still to come are empty dotted circles (the empty stamp). Decorative: nothing here is a
 * button, and the caption says what it shows.
 */
function CareBook() {
  const today = sampleToday(new Date())
  const book = careBook(today)
  const dots = useId()
  return (
    <>
      <H en="care-book" ko={`${book.month}월 케어 수첩`} />
      <Squircle className="overflow-hidden bg-obj px-6 pb-6 pt-7 text-on-obj" data-testid="care-book">
        {/* the notebook's dot grid, in the palette's periwinkle at 45 %: paler on the light lemon page (owner, 12/05 round 5;
            the one see-through colour in the app besides the pickers' backdrops) */}
        <svg className="absolute inset-0 h-full w-full" aria-hidden>
          <defs>
            <pattern id={dots} width={30} height={30} patternUnits="userSpaceOnUse">
              <circle cx={15} cy={15} r={2} fill="var(--color-periwinkle)" fillOpacity={0.45} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${dots})`} />
        </svg>
        <div className="relative grid grid-cols-7" aria-hidden>
          {DAYS.map((d) => (
            <div key={d} className="flex justify-center pb-4 text-caption">
              <Word id={d} block />
            </div>
          ))}
          {book.days.map((d) => (
            <div
              key={d.date}
              className="flex h-[118px] flex-col items-center pt-1"
              style={{ gridColumnStart: d.col + 1, gridRowStart: d.row + 2 }}
              data-testid={`book-${d.date}`}
              data-mark={d.mark?.kind ?? ''}
              data-care={d.mark?.care ?? ''}
            >
              {/* today is underlined, as in every calendar (owner, 12/05 round 7); its circle is just its care's colour */}
              <DateNum date={d.date} today={d.today} className="text-[19px]" />
              <span className="mt-1 flex flex-1 items-center justify-center">
                {d.mark?.kind === 'sticker' && <Sticker mark={d.mark} />}
                {d.mark?.kind === 'today' && <span className={`block rounded-full ${CARE_BG[CARE[d.mark.care].color]}`} style={{ width: MARK, height: MARK }} />}
                {d.mark?.kind === 'planned' && <CheckMark checked={false} size={MARK} />}
              </span>
            </div>
          ))}
        </div>
      </Squircle>
      <p className="mt-4 text-caption" data-testid="care-book-caption">
        케어를 마칠 때마다 스티커가 한 장씩 붙어요 · {book.month}월 스티커 {book.stickers}장
      </p>
    </>
  )
}

export function MyCurl({
  visit,
  open,
  own,
  boing,
}: {
  visit: Visit
  open(d: Detail): void
  own(id: string, on: boolean): void
  boing?: (from: BoingFrom, detail: Detail) => void
}) {
  const l = describe(visit.key)
  const groups = PRODUCTS ? myShelf(PRODUCTS, visit.key, visit.stamps, visit.owned).filter((g) => g.picks.length) : []
  const circles = stampCircles(visit.stamps)
  // the names under the circles take a line only once something is stamped (an empty line would make the bottom gap
  // larger than the top; owner, 12/05 round 7)
  const named = circles.some((s) => s.name)
  const openStamp = (kind: StampKind, letter: string | null, el: HTMLElement) => {
    const detail: Detail = { kind: 'stamp', stamp: kind }
    if (!boing) return open(detail)
    boing({ el, radius: Infinity, look: STAMP_COMBOS[visit.combos[kind]], contentClass: '', content: letter ? <StampLetter letter={letter} /> : null }, detail)
  }
  // Scheme a: a periwinkle page with light lemon objects (#FFFEF5, 12/05 round 5) and burgundy text. The curl card, the
  // care book and the shelf's products are light lemon cards.
  return (
    <>
      <H en="my-curl" ko="내 컬 카드" />
      {/* 40 px of ink gap all round (ipad.css, pad-card): the art has 9 px of empty margin on its left, the code 11.5 px of
          line box over it; the last line is the stamps (their names once stamped) */}
      <Squircle className={`pad-card bg-obj text-on-obj [--lead-left:9px] [--lead-top:11.5px] ${named ? '[--lead-bottom:7px]' : '[--lead-bottom:2.5px]'}`} data-testid="curl-card">
        <div className="flex items-center gap-8">
          {/* the art is square (art.generated.ts), so its box is too: no empty band above and below it */}
          <Silhouette id={l.silhouette} className="h-[170px] w-[170px] shrink-0" />
          <div className="flex min-w-0 flex-col gap-4">
            <span className="text-display leading-none">
              <Styrene text={l.code} block data-testid="curl-code" />
            </span>
            <Triad words={l.triad} className="text-heading" />
            <span className="text-heading font-semibold leading-snug">{l.sentence}</span>
          </div>
        </div>
        <div className="mt-object grid grid-cols-3 gap-4" data-testid="stamps">
          {circles.map((s) => (
            // the stamp's name above its circle, as on the label (owner, 12/05 round 6); its Korean name under it
            <div key={s.kind} className="flex flex-col items-center gap-3 text-center" data-testid={`stamp-${s.kind}`} data-combo={s.letter ? visit.combos[s.kind] : ''}>
              <span className="text-caption">
                <Styrene text={s.title} />
              </span>
              <StampCircle letter={s.letter} combo={visit.combos[s.kind]} title={s.title} onPress={(el) => openStamp(s.kind, s.letter, el)} />
              {named && (
                <span className="min-h-[34px] text-body">
                  {s.name && /^[A-Z]/.test(s.name) ? <Styrene text={s.name} /> : <span className="font-semibold">{s.name ?? ''}</span>}
                </span>
              )}
            </div>
          ))}
        </div>
      </Squircle>

      <CareBook />

      {/* Each product has its 가지고 있어요 beside it: a checked one goes into the recipes (state.ts, own) */}
      <H en="my-shelf" ko="내 재료함" />
      {PRODUCTS === null || groups.length === 0 ? (
        <p className="text-heading" data-testid="shelf-empty">준비 중이에요</p>
      ) : (
        groups.map((g, i) => (
          <section key={g.cat} className={i ? 'mt-section' : ''} data-testid={`shelf-${g.cat}`}>
            <h3 className="mb-object text-heading font-semibold">{g.label}</h3>
            {/* one height for the list's cards: its tallest (owner, 12/05 round 8) */}
            <div className="grid auto-rows-fr gap-4">
              {g.picks.map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <div className="flex min-w-0 flex-1 self-stretch">
                    <ProductCard
                      name={p.name}
                      brand={p.brand}
                      why={p.why}
                      texture={p.texture}
                      photo={p.photo}
                      size="m"
                      onPress={() => open({ kind: 'product', id: p.id })}
                    />
                  </div>
                  <OwnToggleCompact checked={visit.owned.includes(p.id)} name={p.name} onChange={(on) => own(p.id, on)} testid={`own-${p.id}`} />
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </>
  )
}
