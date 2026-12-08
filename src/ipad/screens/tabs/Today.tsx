import { useRef } from 'react'
import { Word } from '../../art/Word.tsx'
import { STYRENE, WORDS } from '../../art/words.generated.ts'
import { MOODS } from '../../content/today.ts'
import type { Action, Detail, Visit } from '../../state.ts'
import { BUTTON_LOOK, Button, ButtonLabel, buttonFace } from '../../ui/Button.tsx'
import { CircleButton, COMBOS } from '../../ui/CircleButton.tsx'
import { RADIUS } from '../../ui/Squircle.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { CareCalendar } from './CareCalendar.tsx'
import { CARE, dayOf, sampleToday, type Care } from './logic.ts'
import { H } from './parts.tsx'
import type { BoingFrom } from './Tabs.tsx'

// The 오늘 file without the hero's box (owner, 12/06 round 10: BI정리/symbol_261126_1Artboard 11 copy 2_오늘탭_상단박스
// 삭제.ai), scaled 1.386: 739 pt is the screen's 1024 px. Across it is the file to the pixel; down it, the file's three
// gaps share out what the screen leaves (Gap), so the hero, the moods and the week with its legend all fit above the
// nav at once: on the iPad (1366 px) and in Safari with its bars (about 1256).

/**
 * One of the file's vertical gaps, in px: it takes its share of the room the screen leaves (by `file`, the gap in the
 * file), never less than `min`.
 */
function Gap({ file, min }: { file: number; min: number }) {
  return <div aria-hidden="true" style={{ flexGrow: file, flexBasis: 0, minHeight: min }} />
}

/**
 * TODAY IS WASH DAY! with WASH DAY! on the file's light periwinkle highlight, as one drawing in em units (its font size
 * is the headline's). The highlight reaches 0.14 em left of the W and 0.15 em past the !, 0.24 em above the caps and
 * 0.19 em below the baseline, as in the file.
 */
function TodayIsWashDay() {
  const a = WORDS['today-is']
  const b = WORDS['wash-day']
  const x = a.advance + STYRENE.space
  const box = { x: x - 0.143, y: -(STYRENE.capHeight + 0.242), w: 0.143 + b.advance + 0.149, h: STYRENE.capHeight + 0.242 + 0.19 }
  const w = box.x + box.w
  return (
    <svg viewBox={`0 ${box.y} ${w} ${box.h}`} width={`${w}em`} height={`${box.h}em`} className="block text-headline" role="img" aria-label="TODAY IS WASH DAY!">
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="var(--color-periwinkle-page)" data-testid="wash-day-mark" />
      <path d={a.d} fill="currentColor" />
      <path d={b.d} fill="currentColor" transform={`translate(${x} 0)`} />
    </svg>
  )
}

export function Today({
  dispatch,
  open,
  boing,
}: {
  visit: Visit
  dispatch(a: Action): void
  open(d: Detail): void
  /**
   * A mood circle grows over the screen before its recipe opens (Tabs.tsx, BoingLayer; owner, 12/06 round 13), and so
   * does [레시피 시작 ›] before the steps pager (round 15).
   */
  boing?(from: BoingFrom, detail: Detail): void
}) {
  const start = useRef<HTMLDivElement>(null)
  const steps: Detail = { kind: 'steps', recipeId: 'mine' }
  const startSteps = () => {
    const el = start.current?.firstElementChild
    if (!boing || !(el instanceof HTMLElement)) return open(steps)
    boing(
      {
        el,
        radius: RADIUS,
        look: BUTTON_LOOK.primary,
        contentClass: buttonFace('primary', 'bar'),
        content: <ButtonLabel forward>레시피 시작</ButtonLabel>,
      },
      steps,
    )
  }
  // today follows the device's date through the exhibition (round 9), and is always the wash day (logic.ts, careMonth)
  const today = sampleToday(new Date())
  const t = dayOf(today)
  const opens = (c: Care) => open(CARE[c].opens)
  // Scheme d: a lemon page with burgundy text; inside 오늘 the file's own colours win (the burgundy button, the four
  // circle combos). The column fills the scroll area (Tabs.tsx gives 오늘 no bottom padding); the gaps take the rest.
  return (
    <div className="flex min-h-full flex-col">
      {/* from the header to the hero: 115 px in the file under the wordmark, 80 of them below the scroll area's top */}
      <Gap file={80} min={36} />
      {/* the hero on the page, no box: the headline with the wordmark's left edge (72 px), [레시피 시작 ›] 42 px from
          the right edge, its top 4 px above the highlighter's */}
      <div className="relative h-[105px] shrink-0 text-burgundy" data-testid="today-panel">
        <div className="absolute left-[12px] top-[4px]">
          <h1>
            <TodayIsWashDay />
          </h1>
          <p className="mt-[12.5px] text-sub font-medium leading-none" data-testid="today-sentence">
            오늘은{' '}
            <span className="underline decoration-[1.5px] underline-offset-[9px]">
              {t.year}년 {t.month}월 {t.date}일 {t.ko}요일, 워시데이
            </span>{' '}
            입니다.
          </p>
        </div>
        <div ref={start} className="absolute -right-[18px] top-0">
          <Button kind="primary" size="bar" forward onPress={startSteps} data-testid="start-recipe">
            레시피 시작
          </Button>
        </div>
      </div>

      <Gap file={193} min={60} />
      {/* its own box, so the section gap above H (first:mt-0) gives way to the Gap */}
      <div>
        <H en="curl-cern" ko="오늘의 헤어 고민" />
      </div>
      <div className="flex justify-between">
        {MOODS.map((m, i) => {
          const words = (
            <>
              <Word id={m.en} className="text-sub" />
              <span className="mt-[12px] text-sub font-semibold leading-none">{m.label}</span>
            </>
          )
          const detail: Detail = { kind: 'recipe', id: m.recipeId }
          return (
            <CircleButton
              key={m.id}
              index={i}
              size={178}
              className="pt-[19px]"
              onPress={(e) =>
                boing
                  ? boing(
                      { el: e.currentTarget, radius: Infinity, look: COMBOS[i % COMBOS.length], contentClass: 'flex-col pt-[19px]', content: words },
                      detail,
                    )
                  : open(detail)
              }
              data-testid={`mood-${m.id}`}
            >
              {words}
            </CircleButton>
          )
        })}
      </div>

      <Gap file={182} min={52} />
      {/* the week, one component with the 레시피 tab's calendar (CareCalendar.tsx; owner, 12/05 round 6). [자세히 보기]
          goes to the 레시피 tab with today's day open. */}
      <CareCalendar
        prefix="day"
        today={today}
        tappable="care"
        onDay={(d) => d.care && opens(d.care)}
        onCare={opens}
        right={
          <div className="-mb-[25px]">
            <TextLink forward onPress={() => dispatch({ type: 'tab', tab: 'recipes', day: today })} className="text-sub" data-testid="week-more">
              자세히 보기
            </TextLink>
          </div>
        }
      />
    </div>
  )
}
