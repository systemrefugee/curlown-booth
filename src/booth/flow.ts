// Booth quiz flow: idle → four questions → result → printing → done, back to idle after 2 min untouched
// (never while printing). Pure; time comes in on the actions.

import type { BoothAnswers, CurlKey, Length, Level } from './result.ts'
import type { PrintResult } from './print/printer.ts'

export type Screen = 'idle' | 'curl' | 'thickness' | 'density' | 'length' | 'result' | 'printing' | 'done'

export interface BoothState {
  screen: Screen
  answers: BoothAnswers
  lastTouch: number
  result?: PrintResult
}

export type BoothAction =
  | { type: 'START'; now: number }
  | { type: 'ANSWER'; value: string | number; now: number }
  | { type: 'BACK'; now: number }
  | { type: 'PRINT'; now: number }
  | { type: 'PRINTED'; result: PrintResult; now: number }
  | { type: 'TICK'; now: number }
  | { type: 'RESET'; now: number }

export const IDLE_MS = 120000 // safety net; visitors restart with 처음으로
/** Safety net: leave the printing screen if no result arrives (the printer itself times out sooner, at PRINT_TIMEOUT_MS). */
export const PRINTING_CEILING_MS = 90000

const EMPTY: BoothAnswers = { curl: null, thickness: null, density: null, length: null }
const ORDER: Screen[] = ['idle', 'curl', 'thickness', 'density', 'length', 'result']
const CURL_FROM: Record<string, CurlKey> = { W: 'W', C: 'C', S: 'S', unknown: 'Q', straight: 'N' }

export function initialBooth(now: number): BoothState {
  return { screen: 'idle', answers: { ...EMPTY }, lastTouch: now }
}

function answer(s: BoothState, value: string | number): BoothState {
  const a = { ...s.answers }
  switch (s.screen) {
    case 'curl': {
      const curl = CURL_FROM[String(value)]
      if (!curl) return s
      return { ...s, answers: { ...a, curl }, screen: 'thickness' }
    }
    case 'thickness':
      return { ...s, answers: { ...a, thickness: Number(value) as Level }, screen: 'density' }
    case 'density':
      return { ...s, answers: { ...a, density: Number(value) as Level }, screen: 'length' }
    case 'length':
      return { ...s, answers: { ...a, length: value as Length }, screen: 'result', result: undefined }
    default:
      return s
  }
}

export function boothReducer(s: BoothState, a: BoothAction): BoothState {
  switch (a.type) {
    case 'TICK':
      if (s.screen === 'printing')
        return a.now - s.lastTouch >= PRINTING_CEILING_MS ? { ...s, screen: 'result', result: { kind: 'error', reason: 'timeout' }, lastTouch: a.now } : s
      if (s.screen === 'idle') return s
      return a.now - s.lastTouch >= IDLE_MS ? initialBooth(a.now) : s
    case 'RESET':
      return initialBooth(a.now)
    case 'START':
      return { ...initialBooth(a.now), screen: 'curl' }
    case 'ANSWER':
      return { ...answer(s, a.value), lastTouch: a.now }
    case 'BACK': {
      const i = ORDER.indexOf(s.screen)
      return i > 0 ? { ...s, screen: ORDER[i - 1], lastTouch: a.now } : s
    }
    case 'PRINT':
      return s.screen === 'result' ? { ...s, screen: 'printing', result: undefined, lastTouch: a.now } : s
    case 'PRINTED': {
      const ok = a.result.kind === 'printed' || a.result.kind === 'dry'
      return { ...s, screen: ok ? 'done' : 'result', result: a.result, lastTouch: a.now }
    }
  }
}
