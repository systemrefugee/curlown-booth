// The booth's screens in the iPad demo's look (docs/superpowers/specs/2026-12-07-booth-redesign.md): its colours, type,
// squircles, buttons, circle combos, art and strand, taken from src/ipad as they are. A CSS px on the Galaxy Tab S8 is
// within 4 % of the iPad's, so the iPad's sizes are kept.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Icon, NavIcon, Pattern, Silhouette, SmallSymbol, Wordmark } from '../ipad/art/Art.tsx'
import { Slash, Styrene, Triad } from '../ipad/art/Styrene.tsx'
import { LABEL_HEAD } from '../ipad/art/phrases.ts'
import { STYRENE } from '../ipad/art/words.generated.ts'
import { useLongPress } from '../ipad/press.ts'
import { CurlStrand } from '../ipad/strand/CurlStrand.tsx'
import { BleedStrand, strandLoops } from '../ipad/ui/BleedStrand.tsx'
import { Button, BUTTON_L, ButtonLabel } from '../ipad/ui/Button.tsx'
import { COMBOS } from '../ipad/ui/CircleButton.tsx'
import { Squircle } from '../ipad/ui/Squircle.tsx'
import { StampDisc } from '../ipad/ui/StampDisc.tsx'
import { EN_IN_CIRCLES, QUIZ, quizLoops, type BoothChoice, type QuizScreen } from './choices'
import { describe, parseKey, type LabelKey } from './result'

/** The bottom bar: [‹ 이전], the count and [처음으로], as the iPad's steps pager and label screen have them. */
export const BAR = 156
/** The page's side margin: three 224 px circle columns and two 8 px gaps fill the 800 px screen's 688 px. */
const SIDE = 56
const COLUMN = 224
const CIRCLE = 196
/** The iPad's slide curve (screens/tabs/Tabs.tsx). */
const EASE = 'cubic-bezier(0.22, 0.8, 0.32, 1)'
const PATTERNS = 8
const SWITCH_MS = 8000

export const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** The visible loops of the progress strand (long-a, the ? types' strand: no curl is known yet). */
const PROGRESS = strandLoops('Q').visible

/** Pointer handlers for the staff gesture: a 3 s hold (the iPad's, press.ts). The target must not scroll or call out. */
function useStaffHold(open: () => void) {
  const press = useLongPress(open)
  return { ...press, onContextMenu: (e: React.MouseEvent) => e.preventDefault(), style: { touchAction: 'none' as const } }
}

// ─── 0 idle ──────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The iPad's idle screen for the booth: burgundy, the eight patterns cross-fading, the lemon wordmark on top (held 3 s:
 * the staff panel), the headline in the middle and one lemon button at the bottom. The sticker over the window says
 * "화면을 눌러 내 컬 타입을 찾아보세요", so a tap anywhere starts too.
 */
export function Idle({ onStart, onStaff }: { onStart(): void; onStaff(): void }) {
  const hold = useStaffHold(onStaff)
  const [cur, setCur] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setCur((c) => (c + 1) % PATTERNS), SWITCH_MS)
    return () => clearInterval(t)
  }, [])
  return (
    <div data-testid="screen-idle" className="absolute inset-0 overflow-hidden bg-burgundy text-cream" onClick={onStart}>
      {Array.from({ length: PATTERNS }, (_, i) => (
        <div key={i} className="absolute inset-0 transition-opacity duration-[2000ms] ease-linear" style={{ opacity: i === cur ? 0.5 : 0 }}>
          <Pattern index={i} className="h-full w-full" />
        </div>
      ))}
      <div className="absolute inset-0 z-10 mx-auto flex max-w-[800px] flex-col items-center pb-[96px] pt-14" style={{ paddingInline: SIDE }}>
        <button
          type="button"
          aria-label="컬로운"
          data-testid="wordmark"
          className="flex min-h-[88px] items-center px-12 select-none"
          {...hold}
          onClick={(e) => e.stopPropagation()}
        >
          <Wordmark className="h-11 text-cream" />
        </button>
        <div className="pointer-events-none flex min-h-0 w-full flex-1 flex-col items-center justify-center text-center">
          <h1 className="text-display font-semibold leading-[1.5]" data-testid="idle-title">
            내 <SmallSymbol />-타입 찾기
          </h1>
          <p className="mt-tight text-heading">소요시간 30초</p>
        </div>
        {/* no handler of its own: the tap reaches the screen's (one start, never two) */}
        <Squircle
          as="button"
          data-testid="start"
          className={`inline-flex items-center justify-center gap-[0.25em] bg-cream font-semibold text-burgundy active:opacity-80 ${BUTTON_L}`}
        >
          <ButtonLabel forward>시작하기</ButtonLabel>
        </Squircle>
      </div>
    </div>
  )
}

// ─── the bottom bar ──────────────────────────────────────────────────────────────────────────────────────────────

/** [처음으로] as the iPad's bottom bar has it alone (label screen): the owner's return icon over its name, in burgundy. */
function HomeItem({ onPress }: { onPress(): void }) {
  return (
    <button type="button" onClick={onPress} data-testid="home" className="flex min-h-[88px] min-w-[120px] flex-col items-center justify-center active:opacity-60">
      <NavIcon name="home" scale={0.88} />
      <span className="mt-[18px] text-sub font-medium leading-none">처음으로</span>
    </button>
  )
}

/**
 * [‹ 이전] on the left (from the second question on), the count in the middle, [처음으로] on the right, all on the
 * vertical middle of [처음으로]'s icon and name, as the iPad's Recipe screen lines its buttons up with it.
 */
export function BottomBar({ step, onBack, onHome }: { step?: number; onBack?(): void; onHome?(): void }) {
  return (
    <div className="relative grid shrink-0 grid-cols-3 items-center px-8 pb-[36px]" style={{ height: BAR }}>
      <div className="justify-self-start">
        {onBack && (
          <Button kind="ghost" back onPress={onBack} data-testid="back">
            이전
          </Button>
        )}
      </div>
      <div className="justify-self-center">
        {step !== undefined && (
          <span className="flex items-end text-caption" role="img" aria-label={`${step}/4`} data-testid="count">
            <Styrene text={String(step)} block />
            <Slash />
            <Styrene text="4" block />
          </span>
        )}
      </div>
      <div className="justify-self-end">{onHome && <HomeItem onPress={onHome} />}</div>
    </div>
  )
}

// ─── 1–4 the questions ───────────────────────────────────────────────────────────────────────────────────────────

/** The progress strand across the top, both ends off the screen's edges, a whole loop more per answer. */
export function ProgressStrand({ answered }: { answered: number }) {
  return (
    <div className="flex h-[128px] shrink-0 flex-col justify-end" role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={answered} aria-label="질문 진행도">
      <BleedStrand curl="Q" loops={quizLoops(answered, PROGRESS)} data-testid="progress-strand" />
    </div>
  )
}

/** A circle answer: the colour pair's circle with the label's word over the Korean answer (and the curl's icon), its line under it. */
function Choice({ c, dim, onPress }: { c: BoothChoice; dim: boolean; onPress(circle: HTMLElement): void }) {
  const circle = useRef<HTMLSpanElement>(null)
  return (
    <button
      type="button"
      data-testid={`choice-${c.value}`}
      data-combo={c.combo}
      className={`flex flex-col items-center transition-opacity duration-200 ${dim ? 'opacity-35' : ''}`}
      style={{ width: COLUMN }}
      onClick={() => circle.current && onPress(circle.current)}
    >
      <span ref={circle} className={`flex flex-col items-center justify-center rounded-full ${COMBOS[c.combo]}`} style={{ width: CIRCLE, height: CIRCLE }}>
        {c.icon && <Icon name={c.icon} className="mb-[14px] h-[42px] w-auto" />}
        {EN_IN_CIRCLES && <Styrene text={c.en} block className="text-sub" />}
        <span className={`${EN_IN_CIRCLES ? 'mt-[12px]' : ''} text-sub font-semibold leading-none`}>{c.ko}</span>
      </span>
      <span className="mt-[16px] text-caption font-medium leading-[1.35] break-keep">{c.sub}</span>
    </button>
  )
}

/** The scale, at most 1, at which `content`'s height fits `room`'s height less its vertical padding. */
function useShrinkToFit(room: RefObject<HTMLElement | null>, content: RefObject<HTMLElement | null>) {
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const roomEl = room.current
    const contentEl = content.current
    if (!roomEl || !contentEl) return
    const fit = () => {
      const { paddingTop, paddingBottom } = getComputedStyle(roomEl)
      const freeHeight = roomEl.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom)
      setScale(Math.min(1, freeHeight / contentEl.offsetHeight))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(roomEl)
    observer.observe(contentEl)
    return () => observer.disconnect()
  }, [room, content])
  return scale
}

/**
 * One question. It slides in from the side it comes from (the iPad's tab slide, shorter); a pick gives its circle the
 * mood circles' 띠용 (pressed in, a bounce), dims the others, and the question slides out as the next comes in.
 */
export function Question({
  screen,
  from,
  onAnswer,
  onBack,
  onHome,
}: {
  screen: QuizScreen
  from: 'next' | 'back'
  onAnswer(v: string | number): void
  onBack?(): void
  onHome(): void
}) {
  const q = QUIZ[screen]
  const body = useRef<HTMLDivElement>(null)
  const choicesRoom = useRef<HTMLDivElement>(null)
  const choicesBox = useRef<HTMLDivElement>(null)
  const choicesScale = useShrinkToFit(choicesRoom, choicesBox)
  const [picked, setPicked] = useState<number | null>(null)
  const busy = useRef(false)

  useLayoutEffect(() => {
    if (reduced() || !body.current) return
    const dx = from === 'back' ? -48 : 48
    body.current.animate([{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE, fill: 'backwards' })
  }, [from])

  const leave = (dx: number, then: () => void) => {
    const el = body.current
    if (reduced() || !el) return then()
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${dx}px)` }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).onfinish = then
  }

  const pick = (i: number, circle: HTMLElement) => {
    if (busy.current) return
    busy.current = true
    setPicked(i)
    const value = q.choices[i].value
    if (reduced()) return onAnswer(value)
    circle.animate(
      [
        { transform: 'scale(1)', easing: 'cubic-bezier(0.3, 0, 0.5, 1)' },
        { transform: 'scale(0.9)', offset: 0.18, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
        { transform: 'scale(1.1)', offset: 0.5, easing: 'cubic-bezier(0.4, 0, 0.4, 1)' },
        { transform: 'scale(1)' },
      ],
      { duration: 440 },
    )
    window.setTimeout(() => leave(-48, () => onAnswer(value)), 380)
  }

  const back = onBack
    ? () => {
        if (busy.current) return
        busy.current = true
        leave(48, onBack)
      }
    : undefined

  return (
    <>
      <div ref={body} className="flex min-h-0 flex-1 flex-col pt-[72px]" style={{ paddingInline: SIDE }} data-testid={`screen-${screen}`}>
        <h1 className="text-title font-semibold leading-[1.3] break-keep">{q.title}</h1>
        {q.helper && <p className="mt-[18px] text-sub font-medium leading-[1.5] break-keep">{q.helper}</p>}
        {/* the answers in the middle of the room the question leaves (a little high, the optical centre), so one row
            and two rows both sit well; the question itself stays put from screen to screen */}
        <div ref={choicesRoom} className="flex min-h-0 flex-1 items-center justify-center pb-[48px] pt-object">
          <div ref={choicesBox} className="flex flex-wrap justify-center gap-x-[8px] gap-y-[40px]" style={{ transform: `scale(${choicesScale})` }} data-testid="choices">
            {q.choices.map((c, i) => (
              <Choice key={String(c.value)} c={c} dim={picked !== null && picked !== i} onPress={(el) => pick(i, el)} />
            ))}
          </div>
        </div>
      </div>
      <BottomBar step={q.step} onBack={back} onHome={onHome} />
    </>
  )
}

// ─── 5–6 the result, and while it prints ─────────────────────────────────────────────────────────────────────────

/** The visitor's own strand, drawn by the pen from nothing when it mounts (the iPad's label screen). */
function DrawnStrand({ curl, className }: { curl: ReturnType<typeof parseKey>['curl']; className: string }) {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setProgress(1), 150)
    return () => clearTimeout(t)
  }, [])
  return <CurlStrand curl={curl} progress={progress} className={className} />
}

/** MY C-TYPE IS… in Styrene outlines around the small C, as the label and the iPad have it. Held 3 s: the staff panel. */
function LabelHead({ onStaff }: { onStaff(): void }) {
  const hold = useStaffHold(onStaff)
  return (
    <p className="flex shrink-0 items-baseline text-title select-none" role="img" aria-label="MY C-TYPE IS…" data-testid="label-head" {...hold}>
      <Styrene text={LABEL_HEAD[0]} />
      <span style={{ marginLeft: `${STYRENE.space}em`, marginRight: '0.08em' }}>
        <SmallSymbol />
      </span>
      <Styrene text={LABEL_HEAD[1]} />
    </p>
  )
}

/**
 * The result as the iPad's label screen shows it (MY C-TYPE IS…, the three words, the silhouette, the code, the
 * sentence, the curl's own strand drawn by the pen), then [출력하기 ›]. While it prints the button gives way to the
 * message and the print's progress (`progress`, 0–1), and the strand draws again; if the slip could not print, a
 * lavender box asks the visitor to remember the code.
 */
export function Result({ labelKey, printing, progress, failed, onPrint, onStaff }: { labelKey: LabelKey; printing: boolean; progress: number; failed: boolean; onPrint(): void; onStaff(): void }) {
  const d = describe(labelKey)
  const { curl } = parseKey(labelKey)
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center pt-[48px] text-center" style={{ paddingInline: SIDE }} data-testid="screen-result">
      {/* the label in the middle of the room over the button; the silhouette is the one part that gives way when the
          room is short (Chrome's bar, the error box) */}
      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center">
        <LabelHead onStaff={onStaff} />
        <Triad words={d.triad} className="mt-3 shrink-0 justify-center text-heading" data-testid="label-triad" />
        <div className="mt-5 flex h-[300px] min-h-[120px] w-full shrink justify-center" data-testid="label-silhouette">
          <Silhouette id={d.silhouette} className="h-full w-auto text-burgundy" />
        </div>
        <p className="mt-2 shrink-0 text-display">
          <Styrene text={d.code} data-testid="label-code" />
        </p>
        <p className="shrink-0 text-heading">{d.sentence}</p>
        <DrawnStrand key={printing ? 'printing' : 'result'} curl={curl} className="mt-6 h-[89px] w-[640px] shrink-0 text-burgundy" />
      </div>
      <div className="flex w-full shrink-0 flex-col items-center gap-object pt-[48px]">
        {failed && !printing && (
          <Squircle className="pad-card w-full bg-lavender text-burgundy" data-testid="print-error">
            <div role="alert">
              <p className="text-heading font-semibold leading-none">결과지가 잠시 쉬고 있어요</p>
              <p className="mt-[18px] text-sub font-medium leading-none">
                이 코드를 기억해 주세요 · <Styrene text={d.code} />
              </p>
            </div>
          </Squircle>
        )}
        {printing ? (
          <div className="flex min-h-button-h flex-col items-center justify-center" aria-live="polite" data-testid="printing">
            <p className="text-heading font-semibold leading-none">결과지가 나오고 있어요</p>
            <p className="mt-[18px] text-sub font-medium leading-[1.5] break-keep">대략 7초 정도 필요해요. 잠시만 기다려 주세요</p>
            <p className="text-sub font-medium leading-[1.5] break-keep">결과지가 나오면 오른쪽 끝을 잡고 아래로 약하게 뜯어 주세요</p>
            <div
              role="progressbar"
              aria-label="출력 진행"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              className="mt-object w-[480px] max-w-full"
              data-testid="print-progress"
            >
              <Squircle className="h-[12px] w-full bg-lavender">
                <Squircle
                  className="h-full bg-burgundy transition-[width] duration-200 ease-linear motion-reduce:transition-none"
                  style={{ width: `${progress * 100}%` }}
                />
              </Squircle>
            </div>
          </div>
        ) : (
          <Button kind="primary" forward onPress={onPrint} data-testid="print">
            출력하기
          </Button>
        )}
      </div>
    </div>
  )
}

// ─── 7 printed ───────────────────────────────────────────────────────────────────────────────────────────────────

const STAMPS = ['BALANCE', 'POROSITY', 'HEALTH'] as const

/**
 * The slip is out: tear it off, then stamp its three empty circles at the stamp
 * board (03). The circles are the label's own, dotted, under their names as on the iPad's label screen; the line under
 * them is the stamp board sticker's. In the dry run (staff), the bitmap that would have printed sits underneath.
 */
export function Done({ preview }: { preview?: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center pt-[120px] text-center" style={{ paddingInline: SIDE }} data-testid="screen-done">
      <h1 className="text-display font-semibold leading-[1.3]">결과지가 나왔어요</h1>
      <p className="mt-[18px] text-heading leading-[1.5] break-keep">오른쪽 끝을 잡고 아래로 약하게 뜯어 주세요</p>
      <div className="mt-section flex w-full justify-around" data-testid="done-stamps">
        {STAMPS.map((t) => (
          <div key={t} className="flex flex-col items-center gap-3">
            <span className="text-caption">
              <Styrene text={t} tracking={0.025} />
            </span>
            <StampDisc letter={null} combo={0} size={136} tone="empty" />
          </div>
        ))}
      </div>
      <p className="mt-object max-w-[600px] text-sub font-medium leading-[1.5] break-keep">나에게 해당하는 답을 찾아 스탬프를 찍어 라벨의 빈칸을 채워 보세요.</p>
      {preview}
    </div>
  )
}
