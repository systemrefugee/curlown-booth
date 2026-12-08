import { useRef, type ReactNode } from 'react'
import type { Action } from '../app/store'
import { useStore } from '../app/StoreContext'
import { diagnosis as copy } from '../content/copy'
import { QUESTIONS, type Layout, type Option, type QuestionData } from '../content/quiz'
import { IllustrationSlot } from '../ui/art'
import { CurlProgress } from '../ui/curl'
import { BackIcon, CheckIcon, CloseIcon } from '../ui/icons'
import { Motif } from '../ui/motifs'
import { Button, Card, IconButton } from '../ui/primitives'
import { isComplete, progressOf, SECTION_COUNT, sectionOf } from './flow'
import type { Answers, MultiField, ScreenId, SingleField } from './types'

// v2: a chosen answer keeps its cream paper and takes a chocolate frame and a filled mark;
// a chocolate fill would swallow the chocolate motif drawings.
const CHOSEN = 'border-chocolate bg-cream'
const UNCHOSEN = 'border-transparent bg-cream hover:border-stone'

// Option values arrive from quiz data as string | number and are stored as given.
const setAnswer = (field: SingleField, value: Option['value']) => ({ type: 'SET_ANSWER', field, value }) as Action
const toggleAnswer = (field: MultiField, value: Option['value']) => ({ type: 'TOGGLE_ANSWER', field, value }) as Action

const FOCUS_RING = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-chocolate'

const LAYOUT: Record<Layout, { grid: string; card: string; motif: number }> = {
  grid2: { grid: 'grid grid-cols-2 gap-3', card: 'min-h-[128px] flex-col items-start', motif: 56 },
  grid3: { grid: 'grid grid-cols-3 gap-2', card: 'min-h-[120px] flex-col items-start', motif: 48 },
  list: { grid: 'flex flex-col gap-2', card: 'min-h-[72px] items-center gap-3', motif: 44 },
}

function Indicator({ type, checked }: { type: 'radio' | 'checkbox'; checked: boolean }) {
  if (type === 'radio') {
    return (
      <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-chocolate bg-cream">
        {checked && <span className="size-2.5 rounded-full bg-chocolate" />}
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`grid size-5 shrink-0 place-items-center border-[1.5px] border-chocolate ${
        checked ? 'bg-chocolate text-cream' : 'bg-cream'
      }`}
    >
      {checked && <CheckIcon />}
    </span>
  )
}

/** A label wrapping a visually hidden native input. Selection shows by fill, a thicker outline, and the indicator. */
function AnswerCard({
  type,
  name,
  option,
  checked,
  layout,
  onChange,
}: {
  type: 'radio' | 'checkbox'
  name: string
  option: Option
  checked: boolean
  layout: Layout
  onChange: () => void
}) {
  const l = LAYOUT[layout]
  const list = layout === 'list'
  return (
    <label
      className={`relative flex cursor-pointer border-2 p-[14px] transition-[border-color] duration-150 ${l.card} ${FOCUS_RING} ${
        checked ? CHOSEN : UNCHOSEN
      }`}
    >
      <input type={type} name={name} value={String(option.value)} checked={checked} onChange={onChange} className="sr-only" />
      {list ? (
        <>
          <Motif name={option.motif} size={l.motif} />
          <span className="flex-1">
            <span className="block text-body font-semibold">{option.label}</span>
            {option.sub && <span className={`block text-caption ${checked ? 'text-chocolate' : 'text-cocoa'}`}>{option.sub}</span>}
          </span>
          <Indicator type={type} checked={checked} />
        </>
      ) : (
        <>
          <span className="flex w-full items-start justify-between">
            <Motif name={option.motif} size={l.motif} />
            <Indicator type={type} checked={checked} />
          </span>
          <span className="mt-3 block">
            <span className={`block font-semibold ${layout === 'grid3' ? 'text-[15px] leading-snug' : 'text-body'}`}>{option.label}</span>
            {option.sub && (
              <span className={`mt-0.5 block text-caption leading-snug ${checked ? 'text-chocolate' : 'text-cocoa'}`}>
                {option.sub}
              </span>
            )}
          </span>
        </>
      )}
    </label>
  )
}

/** Three discrete stops on a track; a native radio group, so arrow keys move the knob. */
function SignalScale({
  field,
  legend,
  labels,
  value,
  onChange,
}: {
  field: 'moisture' | 'protein'
  legend: string
  labels: [string, string, string]
  value: number | null
  onChange: (v: 0 | 1 | 2) => void
}) {
  return (
    <fieldset data-group={field} className="mt-6">
      <legend className="text-body font-semibold">{legend}</legend>
      <div className="relative mt-2">
        <span aria-hidden="true" className="absolute top-[20px] right-[22px] left-[22px] h-1 rounded-full bg-chocolate" />
        <div className="relative flex justify-between">
          {labels.map((label, i) => {
            const checked = value === i
            const align = i === 0 ? 'items-start text-left' : i === 2 ? 'items-end text-right' : 'items-center text-center'
            return (
              <label key={label} className={`flex w-[104px] cursor-pointer flex-col ${align}`}>
                <span className={`grid size-11 place-items-center rounded-full ${FOCUS_RING}`}>
                  <input
                    type="radio"
                    name={field}
                    value={i}
                    checked={checked}
                    onChange={() => onChange(i as 0 | 1 | 2)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`rounded-full ${checked ? 'size-5 bg-chocolate' : 'size-3 border-[1.5px] border-chocolate bg-cream'}`}
                  />
                </span>
                <span className={`mt-1 text-caption ${checked ? 'font-bold' : 'font-normal'}`}>{label}</span>
              </label>
            )
          })}
        </div>
      </div>
    </fieldset>
  )
}

function Options({ q, answers }: { q: Exclude<QuestionData, { kind: 'signals' }>; answers: Answers }) {
  const { dispatch } = useStore()
  const l = LAYOUT[q.layout]
  if (q.kind === 'multi') {
    const selected = answers[q.field] as (string | number)[]
    return (
      <div className={l.grid}>
        {q.options.map((o) => (
          <AnswerCard
            key={o.value}
            type="checkbox"
            name={q.field}
            option={o}
            layout={q.layout}
            checked={selected.includes(o.value)}
            onChange={() => dispatch(toggleAnswer(q.field, o.value))}
          />
        ))}
      </div>
    )
  }
  const field: SingleField = q.kind === 'scalp' ? 'scalpType' : q.field
  return (
    <div className={l.grid}>
      {q.options.map((o) => (
        <AnswerCard
          key={o.value}
          type="radio"
          name={field}
          option={o}
          layout={q.layout}
          checked={answers[field] === o.value}
          onChange={() => dispatch(setAnswer(field, o.value))}
        />
      ))}
    </div>
  )
}

function hintFor(q: QuestionData): string {
  if (q.kind === 'single') return copy.question.hint.single
  if (q.kind === 'multi') return copy.question.hint.multi
  return copy.question.hint[q.kind]
}

/** The group a failed 다음 sends focus to: the first one still missing an answer. */
function firstIncompleteGroup(q: QuestionData, a: Answers): string {
  if (q.kind === 'signals') return a.moisture === null ? 'moisture' : 'protein'
  return 'main'
}

export function QuestionScreen({
  screen,
  attempted,
  answers,
  dir,
}: {
  screen: ScreenId
  attempted: boolean
  answers: Answers
  dir: 1 | -1
}) {
  const { dispatch } = useStore()
  const bodyRef = useRef<HTMLDivElement>(null)
  const q = QUESTIONS[screen]
  const section = sectionOf(screen)
  const complete = isComplete(screen, answers)
  const hint = attempted && !complete ? hintFor(q) : ''
  const first = screen === 'treatment'

  const onNext = () => {
    dispatch({ type: 'NEXT' })
    if (!complete) {
      bodyRef.current
        ?.querySelector<HTMLInputElement>(`[data-group="${firstIncompleteGroup(q, answers)}"] input`)
        ?.focus()
    }
  }

  const title = (
    <legend className="block w-full p-0">
      <h1 tabIndex={-1} data-screen-title="" className="text-h1">
        {q.title}
      </h1>
    </legend>
  )
  const helper = q.helper && (
    <p id="q-helper" className="mt-2 text-body text-cocoa">
      {q.helper}
    </p>
  )
  const describedBy = [q.helper ? 'q-helper' : '', 'q-hint'].filter(Boolean).join(' ')

  let body: ReactNode
  if (q.kind === 'signals') {
    body = (
      <fieldset aria-describedby={describedBy}>
        {title}
        {helper}
        {q.scales.map((s) => (
          <SignalScale
            key={s.field}
            field={s.field}
            legend={s.legend}
            labels={s.labels}
            value={answers[s.field]}
            onChange={(v) => dispatch({ type: 'SET_ANSWER', field: s.field, value: v })}
          />
        ))}
      </fieldset>
    )
  } else {
    body = (
      <>
        <fieldset data-group="main" aria-describedby={describedBy}>
          {title}
          {helper}
          {q.kind === 'single' && q.instruction && (
            <Card className="mt-4 p-4">
              <IllustrationSlot label={q.instruction.slotLabel} className="h-[140px] w-full" />
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-body">
                {q.instruction.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </Card>
          )}
          <div className="mt-5">
            <Options q={q} answers={answers} />
          </div>
        </fieldset>
        {q.kind === 'scalp' && (
          <fieldset className="mt-7" aria-describedby="q-flags-helper">
            <legend className="text-h3">{q.flags.legend}</legend>
            <p id="q-flags-helper" className="mt-1 text-body text-cocoa">
              {q.flags.helper}
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {q.flags.options.map((f) => {
                const checked = answers.scalpFlags.includes(f.value)
                return (
                  <label
                    key={f.value}
                    className={`flex min-h-14 cursor-pointer items-center justify-between border-2 px-[17px] ${FOCUS_RING} ${
                      checked ? CHOSEN : UNCHOSEN
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="scalpFlags"
                      value={f.value}
                      checked={checked}
                      onChange={() => dispatch({ type: 'TOGGLE_ANSWER', field: 'scalpFlags', value: f.value })}
                      className="sr-only"
                    />
                    <span className="text-body font-semibold">{f.label}</span>
                    <Indicator type="checkbox" checked={checked} />
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}
      </>
    )
  }

  return (
    <div className="flex h-full flex-col bg-oat">
      <div className="flex h-11 shrink-0 items-center justify-between px-2">
        <IconButton label={first ? copy.question.backToIntro : copy.question.back} onClick={() => dispatch({ type: 'BACK' })}>
          <BackIcon />
        </IconButton>
        <span className="latin text-[13px] tracking-[0.07em] text-cocoa" aria-hidden="true">
          {copy.question.counter(section)}
        </span>
        <IconButton label={copy.close} onClick={() => dispatch({ type: 'CLOSE_DIAGNOSIS' })}>
          <CloseIcon />
        </IconButton>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={SECTION_COUNT}
        aria-valuenow={section - 1}
        aria-valuetext={copy.question.progressText(section)}
        className="shrink-0 px-6"
      >
        <CurlProgress progress={progressOf(screen)} className="h-7 w-full" />
      </div>

      <div ref={bodyRef} className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div key={screen} className={`px-6 pt-4 pb-6 ${dir === 1 ? 'anim-screen-forward' : 'anim-screen-back'}`}>
          <p className="mb-2 text-[13px] font-semibold text-cocoa">{q.sectionTitle}</p>
          {body}
        </div>
      </div>

      <div className="shrink-0 px-6 pt-2 pb-3">
        <p id="q-hint" aria-live="polite" className="min-h-5 text-caption font-semibold text-tomato">
          {hint}
        </p>
        <Button full className="mt-1" onClick={onNext}>
          {screen === 'porosity' ? copy.question.seeResult : copy.question.next}
        </Button>
      </div>
    </div>
  )
}
