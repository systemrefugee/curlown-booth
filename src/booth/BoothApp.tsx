// Booth page: 4-tap curl quiz → result → 출력하기, in the iPad demo's look (Screens.tsx; docs/superpowers/specs/
// 2026-12-07-booth-redesign.md). The visitor never sees the printer; staff open the panel by holding the wordmark (or,
// past the questions, MY C-TYPE IS…) for 3 s. Printing stays off (dry run) until the staff switch allows it.
import { useEffect, useReducer, useRef, useState } from 'react'
import { boothReducer, initialBooth, type Screen } from './flow'
import { labelKey } from './result'
import { createPrinter, type PrintResult } from './print/printer'
import { createJobProgress, FIRST_PRINT_STAGE_MS, type StageMs, type StageProgress } from './print/progress'
import { stampNumber, type DigitAtlas } from './print/number'
import { bitmapToCanvas, canvasEncode, createNiimbotClient, loadBitmapFromUrl, loadDigitAtlas, transportAvailable } from './print/niimbot'
import { createSwitchableClient, type Transport } from './print/transport'
import type { Bitmap } from './print/bitmap'
import { Staff, type LogEntry } from './Staff'
import { lockOrientation, type Orientation } from './orientation'
import { isQuiz, QUIZ_SCREENS } from './choices'
import { BottomBar, Done, Idle, ProgressStrand, Question, Result } from './Screens'
import { Popup } from '../ipad/ui/Popup.tsx'
import { Squircle } from '../ipad/ui/Squircle.tsx'

function store<T>(key: string, fallback: T): [() => T, (v: T) => void] {
  return [
    () => { try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback } },
    (v) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private window: keep going */ } },
  ]
}
const [readSerial, writeSerial] = store('booth.serial', 0)
const [readLog, writeLog] = store<LogEntry[]>('booth.log', [])
const [readTransport, writeTransport] = store<Transport>('booth.transport', 'usb')
// the fallback is public/booth.webmanifest's orientation: keep the two equal
const [readOrientation, writeOrientation] = store<Orientation>('booth.orientation', 'portrait')
const [readPrintEnabled, writePrintEnabled] = store('booth.printEnabled', false)
const [readStageMs, writeStageMs] = store<StageMs>('booth.printStageMs', FIRST_PRINT_STAGE_MS)

// USB (Web Serial) or Bluetooth (Web Bluetooth), chosen in the staff panel and remembered on this device
const niimbot = createSwitchableClient(
  { usb: () => createNiimbotClient('usb'), bluetooth: () => createNiimbotClient('bluetooth') },
  readTransport() === 'bluetooth' ? 'bluetooth' : 'usb',
  { available: transportAvailable, remember: writeTransport },
)
let atlas: DigitAtlas | null = null
const printer = createPrinter({
  client: niimbot,
  loadBitmap: loadBitmapFromUrl,
  encode: canvasEncode,
  stamp: (b, n) => (atlas ? stampNumber(b, atlas, n) : b),
})

function BitmapView({ bitmap, scale }: { bitmap: Bitmap; scale: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const canvas = bitmapToCanvas(bitmap)
    canvas.style.width = `${bitmap.width * scale}px`
    canvas.style.imageRendering = 'pixelated'
    canvas.dataset.testid = 'dry-bitmap'
    ref.current?.replaceChildren(canvas)
  }, [bitmap, scale])
  return <div ref={ref} className="inline-block bg-white" />
}

/** How many questions are answered on a screen: the progress strand's loops. */
const answeredOn = (s: Screen) => (isQuiz(s) ? QUIZ_SCREENS.indexOf(s) : 4)

export function BoothApp() {
  const [state, dispatch] = useReducer(boothReducer, Date.now(), initialBooth)
  const [staffOpen, setStaffOpen] = useState(false)
  const [printEnabled, setPrintEnabled] = useState(readPrintEnabled)
  const [log, setLog] = useState<LogEntry[]>(readLog)
  const [lastBitmap, setLastBitmap] = useState<Bitmap | null>(null)
  const [printProgress, setPrintProgress] = useState(0)
  const [orientation, setOrientation] = useState<Orientation>(readOrientation)
  const [orientationApplied, setOrientationApplied] = useState(true)
  // [처음으로] asks first, as on the iPad (its Popup); the 2-minute timeout never asks
  const [homeAsk, setHomeAsk] = useState(false)
  // which side the next question comes in from
  const [from, setFrom] = useState<'next' | 'back'>('next')

  useEffect(() => {
    const id = setInterval(() => dispatch({ type: 'TICK', now: Date.now() }), 1000)
    loadDigitAtlas().then((a) => { atlas = a }).catch(() => { atlas = null })
    niimbot.reconnect?.().catch(() => false)
    return () => clearInterval(id)
  }, [])
  // the browser refuses a hidden page's lock
  useEffect(() => {
    const applyWhenVisible = () => {
      if (document.visibilityState === 'visible') lockOrientation(orientation).then(setOrientationApplied)
    }
    applyWhenVisible()
    document.addEventListener('visibilitychange', applyWhenVisible)
    return () => document.removeEventListener('visibilitychange', applyWhenVisible)
  }, [orientation])
  // back at idle (the timeout), nothing is left asking
  useEffect(() => {
    if (state.screen === 'idle') setHomeAsk(false)
  }, [state.screen])

  const key = labelKey(state.answers)
  const now = () => Date.now()
  const reset = () => {
    setHomeAsk(false)
    dispatch({ type: 'RESET', now: now() })
  }

  async function print() {
    if (!key) return
    dispatch({ type: 'PRINT', now: now() })
    const serial = readSerial() + 1
    writeSerial(serial)
    const started = performance.now()
    setPrintProgress(0)
    // a device may hold times saved before a stage existed
    const jobProgress = createJobProgress({ ...FIRST_PRINT_STAGE_MS, ...readStageMs() }, () => performance.now())
    const progressTimer = setInterval(() => setPrintProgress(jobProgress.shareDone()), 100)
    const stageFailures: string[] = []
    const reportStage = (p: StageProgress) => {
      if (p.failure) stageFailures.push(`${p.stage} failed: ${p.failure}`)
      jobProgress.report(p)
    }
    let result: PrintResult
    try {
      result = await printer.printLabel(key, printEnabled, serial, reportStage)
    } catch (e) {
      result = { kind: 'error', reason: 'failed', message: e instanceof Error ? e.message : String(e) }
    } finally {
      clearInterval(progressTimer)
    }
    const measuredStageMs = jobProgress.stageMs()
    if (result.kind === 'printed' && measuredStageMs) writeStageMs(measuredStageMs)
    const ms = Math.round(performance.now() - started)
    if ('bitmap' in result && result.bitmap) setLastBitmap(result.bitmap)
    const resultDetail = result.kind === 'error' ? `${result.reason}${result.message ? ` · ${result.message}` : ''}` : ''
    const entry: LogEntry = { at: new Date().toLocaleTimeString('ko-KR'), key, serial, kind: result.kind, ms, detail: [resultDetail, ...stageFailures].filter(Boolean).join(' · ') }
    const next = [entry, ...log].slice(0, 20)
    setLog(next)
    writeLog(next)
    dispatch({ type: 'PRINTED', result, now: now() })
  }

  const s = state.screen
  const openStaff = () => setStaffOpen(true)
  const failed = state.result?.kind === 'error' || state.result?.kind === 'busy'
  const dry = s === 'done' && state.result?.kind === 'dry' ? state.result.bitmap : null

  return (
    <div data-scheme="base" className={`fixed inset-0 overflow-hidden ${s === 'idle' ? 'bg-burgundy' : 'bg-page'} text-ink`}>
      {s === 'idle' ? (
        <Idle onStart={() => { setFrom('next'); dispatch({ type: 'START', now: now() }) }} onStaff={openStaff} />
      ) : (
        <div className="relative mx-auto flex h-full max-w-[800px] flex-col">
          {isQuiz(s) && (
            <>
              <ProgressStrand answered={answeredOn(s)} />
              <Question
                key={s}
                screen={s}
                from={from}
                onAnswer={(value) => { setFrom('next'); dispatch({ type: 'ANSWER', value, now: now() }) }}
                onBack={s === 'curl' ? undefined : () => { setFrom('back'); dispatch({ type: 'BACK', now: now() }) }}
                onHome={() => setHomeAsk(true)}
              />
            </>
          )}
          {(s === 'result' || s === 'printing') && key && (
            <>
              <Result labelKey={key} printing={s === 'printing'} progress={printProgress} failed={failed} onPrint={print} onStaff={openStaff} />
              <BottomBar
                onBack={s === 'result' ? () => { setFrom('back'); dispatch({ type: 'BACK', now: now() }) } : undefined}
                onHome={s === 'result' ? () => setHomeAsk(true) : undefined}
              />
            </>
          )}
          {s === 'done' && (
            <>
              <Done
                preview={
                  dry && (
                    <Squircle className="pad-box mt-section flex flex-col items-center gap-3 bg-lavender text-burgundy" data-testid="dry-run">
                      <p className="max-w-[420px] text-caption leading-[1.4] break-keep">연습 모드 · 출력 허용이 꺼져 있어서 프린터로 보내지 않았어요. 아래가 보낼 그림이에요.</p>
                      <BitmapView bitmap={dry} scale={0.3} />
                    </Squircle>
                  )
                }
              />
              {/* the visit is over: the next visitor's tap goes straight back, no question */}
              <BottomBar onHome={reset} />
            </>
          )}
          {homeAsk && (
            <Popup
              testid="home-prompt"
              yes={{ label: '네', onPress: reset, testid: 'home-yes' }}
              no={{ label: '아니요', onPress: () => setHomeAsk(false), testid: 'home-no' }}
            >
              <p className="text-center text-title font-semibold leading-snug">처음으로 돌아갈까요?</p>
            </Popup>
          )}
        </div>
      )}

      {staffOpen && (
        <Staff
          printer={printer}
          connection={niimbot}
          printEnabled={printEnabled}
          onPrintEnabled={(on) => { writePrintEnabled(on); setPrintEnabled(on) }}
          orientation={orientation}
          orientationApplied={orientationApplied}
          onOrientation={(o) => { writeOrientation(o); setOrientation(o) }}
          lastBitmap={lastBitmap}
          log={log}
          onClose={() => setStaffOpen(false)}
          renderBitmap={(b) => <BitmapView bitmap={b} scale={0.4} />}
        />
      )}
    </div>
  )
}
