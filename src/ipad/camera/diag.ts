// On-device camera diagnostics for the staff panel (12/06: the label QR read with the panel open and did nothing with it
// closed). CameraService and CameraLayer report into one CameraDiag; StaffLayer reads it. Everything here is pure (the
// caller passes the clock), so the tests drive it directly.
import type { LabelKey } from '../../booth/result.ts'
import type { DropReason } from '../screens/scanGate.ts'
import { CLOSER_OUT, CUE_TEXT, FARTHER_OUT, type Cue, type Spot } from './guide.ts'
import type { AppState } from '../state.ts'

/** What the reducer did with a read the gate let through. */
export type Outcome = 'visit' | 'prompt' | 'same'

export interface GateDecision {
  at: number
  key: LabelKey
  drop: DropReason | null
  outcome: Outcome | null
}

export interface Counters {
  /** decode attempts */
  decodes: number
  /** health samples (every 200 ms) and how many of them saw a new frame */
  samples: number
  fresh: number
  /** decodes that read a QR (any text), and decodes that found a QR they could not read */
  reads: number
  seen: number
  /** reads that became a visit */
  visits: number
  restarts: number
  /** the video paused on its own while the stream was live */
  pauses: number
}

const ZERO: Counters = { decodes: 0, samples: 0, fresh: 0, reads: 0, seen: 0, visits: 0, restarts: 0, pauses: 0 }

/** What happened between the staff panel closing and opening again. */
export interface ClosedSummary extends Counters {
  seconds: number
  lastDecodeAt: number | null
  lastRead: { text: string; at: number } | null
  gate: GateDecision | null
}

/** Rate and cost over the last RATE_WINDOW_MS. */
export const RATE_WINDOW_MS = 3000

export class CameraDiag {
  c: Counters = { ...ZERO }
  lastDecodeAt: number | null = null
  lastRead: { text: string; at: number } | null = null
  /** the last read's parse: its label key, or null when the text holds no label code */
  lastParse: { key: LabelKey | null; at: number } | null = null
  /** a QR in view that did not decode (too small, blurred, cut off) */
  lastSeenAt: number | null = null
  lastGate: GateDecision | null = null
  lastRestart: { reason: string; at: number } | null = null
  lastFreshAt: number | null = null
  /** the label-sized QR last in view (guide.ts) and what the idle line said then */
  lastSpot: (Spot & { at: number }) | null = null
  cue: Cue = 'base'
  closed: ClosedSummary | null = null
  private recent: { at: number; ms: number }[] = []
  private mark: { at: number; c: Counters } | null = null

  decoded(now: number, ms: number, texts: string[], parsed: (LabelKey | null)[], unread: number): void {
    this.c.decodes++
    this.lastDecodeAt = now
    this.recent.push({ at: now, ms })
    while (this.recent.length && this.recent[0].at < now - RATE_WINDOW_MS) this.recent.shift()
    if (texts.length) {
      this.c.reads++
      this.lastRead = { text: texts[0], at: now }
      const key = parsed.find((k) => k !== null) ?? null
      this.lastParse = { key, at: now }
    }
    if (unread > 0) {
      this.c.seen++
      this.lastSeenAt = now
    }
  }

  /** A decoded frame's label QR (guide.ts best()), if any, and the idle line's cue after it. */
  looked(now: number, s: Spot | null, cue: Cue): void {
    if (s) this.lastSpot = { ...s, at: now }
    this.cue = cue
  }

  sampled(now: number, fresh: boolean): void {
    this.c.samples++
    if (fresh) {
      this.c.fresh++
      this.lastFreshAt = now
    }
  }

  gated(d: GateDecision): void {
    this.lastGate = d
    if (d.outcome === 'visit') this.c.visits++
  }

  restarted(now: number, reason: string): void {
    this.c.restarts++
    this.lastRestart = { reason, at: now }
  }

  paused(): void {
    this.c.pauses++
  }

  /** Decodes per second and mean ms per decode over the last RATE_WINDOW_MS. */
  rate(now: number): { perSec: number; ms: number | null } {
    const r = this.recent.filter((d) => d.at >= now - RATE_WINDOW_MS)
    return { perSec: r.length / (RATE_WINDOW_MS / 1000), ms: r.length ? r.reduce((a, d) => a + d.ms, 0) / r.length : null }
  }

  /** The staff panel opened or closed. Opening sums up what happened while it was closed. */
  panel(open: boolean, now: number): void {
    if (!open) {
      this.mark = { at: now, c: { ...this.c } }
      return
    }
    const m = this.mark
    if (!m) return
    const d = {} as Counters
    for (const k of Object.keys(ZERO) as (keyof Counters)[]) d[k] = this.c[k] - m.c[k]
    const since = <T extends { at: number }>(v: T | null) => (v && v.at >= m.at ? v : null)
    this.closed = {
      ...d,
      seconds: Math.round((now - m.at) / 1000),
      lastDecodeAt: this.lastDecodeAt !== null && this.lastDecodeAt >= m.at ? this.lastDecodeAt : null,
      lastRead: since(this.lastRead),
      gate: since(this.lastGate),
    }
    this.mark = null
  }
}

/** What the reducer made of a scan: compare the state before and after `reduce(state, {type: 'scanned', key})`. */
export function scanOutcome(prev: AppState, next: AppState, key: LabelKey): Outcome {
  if (next === prev) return 'same'
  if (next.prompt === key && prev.prompt !== key) return 'prompt'
  if (next.screen === 'label' && next.visit?.key === key) return 'visit'
  return 'same'
}

// ------------------------------------------------------------ panel text
export function ago(now: number, at: number | null | undefined): string {
  if (at === null || at === undefined) return '없음'
  const s = Math.max(0, Math.round((now - at) / 1000))
  if (s < 60) return `${s}초 전`
  const m = Math.floor(s / 60)
  return m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`
}

const DROP_KO: Record<DropReason, string> = {
  staff: '안 보냄 · 직원 패널이 열려 있어요 (읽기만 확인, 닫으면 방문 시작)',
  declined: '안 보냄 · [아니요]한 라벨이라 15초 동안 조용히',
  cooldown: '안 보냄 · 방금 끝난 라벨이 아직 카메라 앞에 있어요 (1.5초 떼었다 대면 바로, 계속 대고 있으면 10초 뒤 읽어요)',
}
const OUTCOME_KO: Record<Outcome, string> = {
  visit: '보냄 → 방문 시작',
  prompt: '보냄 → "새로운 라벨" 질문',
  same: '보냄 → 변화 없음 (지금 그 라벨을 보는 중)',
}

export function gateText(d: GateDecision | null): string {
  if (!d) return '없음'
  return `${d.key} ${d.drop ? DROP_KO[d.drop] : d.outcome ? OUTCOME_KO[d.outcome] : '보냄'}`
}

/** The idle guidance, for calibrating on the iPad: the last label QR's size and place, and what the line said. */
export function spotText(d: Pick<CameraDiag, 'lastSpot' | 'cue'>, now: number): string {
  const s = d.lastSpot
  const size = s
    ? `${s.ppm.toFixed(1)} px/칸 (알맞음 ${CLOSER_OUT}–${FARTHER_OUT}) · 가장자리까지 ${Math.round(s.edge)} px · ${s.valid ? '읽음' : '못 읽음'} (${ago(now, s.at)})`
    : '없음'
  return `라벨 QR 크기 ${size} · 안내 "${CUE_TEXT[d.cue]}"`
}

export function parseText(p: { key: LabelKey | null } | null): string {
  if (!p) return '없음'
  return p.key ?? '코드 없음 (라벨 QR이 아니에요)'
}

/** One line for the panel: what happened while it was closed. */
export function closedText(s: ClosedSummary | null, now: number): string[] {
  if (!s) return ['패널을 닫았다 다시 열면, 닫혀 있던 동안의 기록이 여기 나와요.']
  const fresh = s.samples ? Math.round((100 * s.fresh) / s.samples) : 0
  return [
    `닫혀 있던 ${s.seconds}초 동안: 해독 ${s.decodes}회 · 새 프레임 ${fresh}% (${s.fresh}/${s.samples}) · 다시 켬 ${s.restarts}회 · 멈춤 ${s.pauses}회`,
    `  QR 읽음 ${s.reads}회 · QR 보였지만 못 읽음 ${s.seen}회 · 방문 시작 ${s.visits}회 · 마지막 해독 ${ago(now, s.lastDecodeAt)}`,
    `  그동안 읽은 값 ${s.lastRead ? s.lastRead.text : '없음'} · 판단 ${s.gate ? gateText(s.gate) : '없음'}`,
  ]
}
