// The booth's four questions as the iPad draws a set of choices (docs/superpowers/specs/2026-12-07-booth-redesign.md):
// circle buttons like the 오늘 tab's mood circles, each with the word the printed label uses for that answer (Styrene
// outlines) over the Korean answer, the curl's icon, and its short line under the circle. Pure, so the screen and the
// tests share it. The questions' wording is the booth's as before (content/quiz.ts + the two booth-only answers).
import { QUESTIONS } from '../content/quiz.ts'
import { describe, type CurlKey, type Level } from './result.ts'
import type { Screen } from './flow.ts'

export type QuizScreen = 'curl' | 'thickness' | 'density' | 'length'
export const QUIZ_SCREENS: readonly QuizScreen[] = ['curl', 'thickness', 'density', 'length']

/**
 * The label's word inside each circle, over the Korean answer, as the mood circles have FRIZZY over 부스스 (my call,
 * 12/07: the visitor's answer is the word their label will print). false: the Korean answer alone.
 */
export const EN_IN_CIRCLES = true

/** The iPad's art icons (src/ipad/art.generated.ts) the curl answers carry. */
export type ChoiceIcon = 'wave' | 'loop' | 'spiral' | 'exclamation' | 'question'

export interface BoothChoice {
  /** What the flow's ANSWER takes (flow.ts). */
  value: string | number
  /** The Korean answer in the circle. */
  ko: string
  /** The label's word for it (Styrene outlines). */
  en: string
  /** The short line under the circle. */
  sub: string
  icon?: ChoiceIcon
  /** Its colour pair, an index into the iPad's circle combos (ui/CircleButton.tsx, COMBOS). */
  combo: number
}

export interface BoothQuestion {
  step: 1 | 2 | 3 | 4
  title: string
  helper?: string
  choices: BoothChoice[]
}

interface Source {
  title: string
  helper?: string
  options: { value: string | number; label: string; sub?: string }[]
}
const source = (s: unknown) => s as Source

/** "물결(W)" → "물결": in the circle the label's word (WAVY) carries the letter. */
const bare = (label: string) => label.replace(/\s*\([A-Z]\)$/, '')

const CURL_OF: Record<string, CurlKey> = { W: 'W', C: 'C', S: 'S', straight: 'N', unknown: 'Q' }
const ICON: Record<string, ChoiceIcon> = { W: 'wave', C: 'loop', S: 'spiral', straight: 'exclamation', unknown: 'question' }

/** The label's three words for a curl, a thickness and a density (result.ts, describe). */
const triad = (curl: CurlKey, thickness: Level, density: Level) => describe(`${curl}${thickness}${density}-L`).triad

/**
 * Circles take the four colour pairs in turn from the first, like every set of circle buttons in the app (owner, 12/05
 * evening): periwinkle, lavender, pink, burgundy, then periwinkle again.
 */
const inTurn = <T extends Omit<BoothChoice, 'combo'>>(list: T[]): (T & { combo: number })[] => list.map((c, i) => ({ ...c, combo: i % 4 }))

function build(): Record<QuizScreen, BoothQuestion> {
  const pattern = source(QUESTIONS.pattern)
  const curlOptions = [
    ...pattern.options.filter((o) => o.value !== 'unknown'),
    { value: 'straight', label: '생머리예요', sub: '곧게 떨어져요' },
    ...pattern.options.filter((o) => o.value === 'unknown'),
  ]
  const thickness = source(QUESTIONS.thickness)
  const density = source(QUESTIONS.density)
  return {
    curl: {
      step: 1,
      title: pattern.title,
      helper: pattern.helper,
      choices: inTurn(
        curlOptions.map((o) => ({
          value: o.value,
          ko: bare(o.label),
          en: triad(CURL_OF[String(o.value)], 1, 1)[0],
          sub: o.sub ?? '',
          icon: ICON[String(o.value)],
        })),
      ),
    },
    thickness: {
      step: 2,
      title: thickness.title,
      helper: thickness.helper,
      choices: inTurn(thickness.options.map((o) => ({ value: o.value, ko: o.label, en: triad('W', Number(o.value) as Level, 1)[1], sub: o.sub ?? '' }))),
    },
    density: {
      step: 3,
      title: density.title,
      helper: density.helper,
      choices: inTurn(density.options.map((o) => ({ value: o.value, ko: o.label, en: triad('W', 1, Number(o.value) as Level)[2], sub: o.sub ?? '' }))),
    },
    // short on the left, long on the right, as the iPad keypad's 길이 slider (owner, 12/05 round 8)
    length: {
      step: 4,
      title: '지금 머리 길이는요?',
      helper: '어깨를 기준으로 골라 주세요.',
      choices: inTurn([
        { value: 'S', ko: '짧은 머리', en: 'SHORT', sub: '어깨 위예요' },
        { value: 'L', ko: '긴 머리', en: 'LONG', sub: '어깨에 닿거나 더 길어요' },
      ]),
    },
  }
}

export const QUIZ: Record<QuizScreen, BoothQuestion> = build()

export const isQuiz = (s: Screen): s is QuizScreen => (QUIZ_SCREENS as readonly string[]).includes(s)

/**
 * The progress strand's loops on a question: the visible loops shared out over the four answers, each resting on a
 * whole loop (owner, 12/06 round 11). `answered` 0–4.
 */
export function quizLoops(answered: number, visible: number): number {
  return Math.round((visible * Math.min(4, Math.max(0, answered))) / 4)
}
