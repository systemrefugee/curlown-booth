import { useContext, useEffect, useRef } from 'react'
import { AppContext } from '../context.ts'
import { CameraService } from '../camera/CameraService.ts'
import { scanOutcome, type Outcome } from '../camera/diag.ts'
import { GUIDE0, READ_DELAY_MS, best, guide, spots, type Frame, type Guide, type GuideEvent } from '../camera/guide.ts'
import type { LabelKey } from '../../booth/result.ts'
import { reduce } from '../state.ts'
import { CAMERA_HIDDEN_OPACITY, CORNER, IDLE_PREVIEW } from '../ui/layout.ts'
import { Squircle } from '../ui/Squircle.tsx'
import { NO_SIGHT, gateScan, sight, type Declined, type Sight } from './scanGate.ts'
import { setCameraBus, useCameraBus } from './cameraBus.ts'
import type { ScreenProps } from './types.ts'

declare global {
  interface Window {
    /** ipad:check injects a scan here (scripts/ipad/check.ts): the same path as a decoded QR, from the gate on. */
    __curlownScan?: (key: LabelKey) => void
    /** ipad:check and the soak read the camera's counters here (the staff panel shows the same). */
    __curlownDiag?: () => { decodes: number; perSec: number; ms: number | null; visits: number; restarts: number; pauses: number; fresh: number; samples: number }
  }
}

/**
 * Owns the one <video> and the one CameraService. It is always mounted: the stream is never stopped and the element
 * never remounted, only moved, resized and faded.
 *
 * On idle the video is the visitors' live preview (owner, 12/06): there is no laser to aim with, so they see where to
 * hold the label. Small, at the bottom centre right above the camera (IDLE_PREVIEW), at full opacity, drawn as a mirror
 * (settings.previewMirror; the frames themselves are not mirrored, and the decoder reads them as they are). Idle's
 * guidance line (camera/guide.ts) says what the camera makes of the label; this layer feeds it.
 *
 * After idle no visitor sees the video (owner, 12/05 evening and 12/06), yet it must stay painted. On the real iPad
 * (12/06) the label QR read with the staff panel open, where the video is on top and fully shown, and did nothing with
 * the panel closed, where the video lay UNDER the opaque screens (z -1) at the same size. So the video is never covered:
 * it sits ON TOP of every visitor screen (z 45, under the staff panel's z 50) at opacity CAMERA_HIDDEN_OPACITY (1 %):
 * really composited and painted, at its real size, inside the viewport, but at 1 % a visitor cannot see it (at most 3
 * of 255 levels of change). It is pointer-events: none, so taps pass through; at the bottom left (CORNER). It is never
 * display:none, visibility:hidden, opacity 0, 0-size or off-screen. The staff panel shows it at full opacity (top right
 * in the sheet); its 카메라 보이기 switch (settings.preview) shows it to visitors after idle too.
 */
export function CameraLayer({ state, dispatch }: ScreenProps) {
  const { settings } = useContext(AppContext)
  const { status, staffOpen } = useCameraBus()
  const videoRef = useRef<HTMLVideoElement>(null)
  const service = useRef<CameraService | null>(null)
  const latest = useRef({ settings, dispatch, state })
  latest.current = { settings, dispatch, state }
  // The gate (scanGate.ts: the label that just ended, a label the visitor said [아니요] to, reads while the staff panel
  // is open), what the camera has seen of the labels, the idle guidance, and a visit about to open.
  const gate = useRef<{
    lastKey: string | null
    idleSince: number | null
    screen: string
    declined: Declined | null
    staffOpen: boolean
    sight: Sight
    guide: Guide
    pending: LabelKey | null
  }>({ lastKey: null, idleSince: null, screen: state.screen, declined: null, staffOpen, sight: NO_SIGHT, guide: GUIDE0, pending: null })
  gate.current.staffOpen = staffOpen
  if (state.visit) gate.current.lastKey = state.visit.key
  // The screen as rendered, at render: a frame decoded between this render and its effects must already see idle (and
  // when it began), or the label lying at the camera when the idle timeout fires reopens its visit at once.
  if (state.screen !== gate.current.screen) {
    gate.current.idleSince = state.screen === 'idle' ? Date.now() : null
    gate.current.screen = state.screen
  }
  // The guidance line starts over whenever idle (with the panel closed) begins.
  const setGuide = (g: Guide) => {
    const before = gate.current.guide.cue
    gate.current.guide = g
    service.current?.diag.looked(Date.now(), null, g.cue)
    if (g.cue !== before) setCameraBus({ guide: g.cue })
  }
  useEffect(() => setGuide(GUIDE0), [state.screen])
  useEffect(() => setGuide(GUIDE0), [staffOpen])
  // [아니요]: the reducer hands over a new object each time; that label is quiet from now on (scanGate.ts).
  useEffect(() => {
    if (state.declined) gate.current.declined = { key: state.declined.key, lastSeen: Date.now() }
  }, [state.declined])
  // a new visit forgets any [아니요]
  const visitKey = state.visit?.key ?? null
  useEffect(() => {
    if (state.declined === null) gate.current.declined = null
  }, [visitKey, state.declined])

  useEffect(() => {
    const g = gate.current
    const guiding = () => g.screen === 'idle' && !g.staffOpen
    const step = (e: GuideEvent, now: number) => {
      if (guiding()) setGuide(guide(g.guide, e, now))
    }

    // A read the gate let through, to the reducer.
    const send = (key: LabelKey) => {
      const now = Date.now()
      if (g.staffOpen) {
        // the panel opened while it waited: shown there only (scanGate.ts, gateScan)
        service.current?.diag.gated({ at: now, key, drop: 'staff', outcome: null })
        return
      }
      // What the reducer will make of it, for the staff panel (the reducer is pure: the same call, without the dispatch).
      // A read that changes nothing (the open visit's own label) is not sent: dispatched right behind a 'timeout' or a
      // [네] not yet rendered, it would land on idle and reopen the visit that just ended.
      const prev = latest.current.state
      const next = reduce(prev, { type: 'scanned', key }, () => 0.5)
      const outcome: Outcome = scanOutcome(prev, next, key)
      if (next !== prev) latest.current.dispatch({ type: 'scanned', key })
      service.current?.diag.gated({ at: now, key, drop: null, outcome })
    }

    const onFrame = (f: Frame) => {
      const now = Date.now()
      const found = spots(f)
      const keys = [...new Set(f.found.flatMap((x) => (x.valid && x.key ? [x.key] : [])))]
      step({ type: 'frame', spots: found }, now)
      service.current?.diag.looked(now, best(found), g.guide.cue)
      for (const key of keys) {
        if (g.pending) continue // a visit opens in a moment
        const r = gateScan(key, { screen: g.screen, lastKey: g.lastKey, idleSince: g.idleSince, now, staffOpen: g.staffOpen, declined: g.declined, sight: g.sight })
        g.declined = r.declined
        if (r.drop) {
          if (r.drop === 'cooldown') step({ type: 'again' }, now)
          service.current?.diag.gated({ at: now, key, drop: r.drop, outcome: null })
        } else if (guiding()) {
          // idle: "코드를 읽고 있어요." for READ_DELAY_MS, then the visit
          g.pending = key
          step({ type: 'reading' }, now)
          setTimeout(() => {
            g.pending = null
            send(key)
          }, READ_DELAY_MS)
        } else send(key)
      }
      // after the gate: it must see whether the label was away before this frame
      g.sight = sight(g.sight, now, { qr: found.length > 0 || keys.length > 0, keys })
    }

    window.__curlownScan = (key) => onFrame({ w: 0, h: 0, found: [{ valid: true, key, pts: null, version: '' }] })
    window.__curlownDiag = () => {
      const d = service.current?.diag
      const r = d?.rate(Date.now())
      const c = d?.c
      return { decodes: c?.decodes ?? 0, perSec: r?.perSec ?? 0, ms: r?.ms ?? null, visits: c?.visits ?? 0, restarts: c?.restarts ?? 0, pauses: c?.pauses ?? 0, fresh: c?.fresh ?? 0, samples: c?.samples ?? 0 }
    }
    // A stalled camera sends no frames: the line still goes back to the base prompt.
    const tick = setInterval(() => step({ type: 'tick' }, Date.now()), 250)
    if (service.current || !videoRef.current) return () => clearInterval(tick) // StrictMode runs effects twice: still one service
    const svc = new CameraService({
      onFrame,
      onStatus: (s) => setCameraBus({ status: s }),
      getSettings: () => latest.current.settings,
    })
    service.current = svc
    setCameraBus({ service: svc })
    svc.attach(videoRef.current)
    void svc.start()
    return () => clearInterval(tick)
  }, [])

  const idle = state.screen === 'idle'
  const mode = staffOpen ? 'staff' : idle ? 'idle' : 'corner'
  // Idle: the preview, its width from the video's own shape (9:16 on the upside-down iPad).
  const [vw, vh] = status.video && status.video[0] > 0 && status.video[1] > 0 ? status.video : [720, 1280]
  const idleW = Math.round((IDLE_PREVIEW.h * vw) / vh)
  // On top of every visitor screen (z 45, under the staff panel), on top of the staff panel (z 60). Placed without a
  // transform, like in the staff panel: the only differences left are the place, the size and the opacity.
  const box = {
    idle: { w: idleW, h: IDLE_PREVIEW.h, pos: 'z-[45]', at: { left: `calc(50% - ${idleW / 2}px)`, bottom: IDLE_PREVIEW.bottom } },
    corner: { w: CORNER.w, h: CORNER.h, pos: 'z-[45]', at: { left: CORNER.left, bottom: CORNER.bottom } },
    staff: { w: 420, h: 236, pos: 'right-12 top-12 z-[60]', at: {} },
  }[mode]
  const opacity = mode !== 'corner' || settings.preview ? 1 : CAMERA_HIDDEN_OPACITY
  // The preview as a mirror, and turned if this iPad needs it (settings.ts); the decoder reads the frames as they are.
  const transform = [settings.previewTurn && 'rotate(180deg)', settings.previewMirror && 'scaleX(-1)'].filter(Boolean).join(' ') || 'none'

  // Over the staff panel it is in base colours, whatever tab is behind. The "camera restarting" note is for staff
  // only; the staff panel lists the camera's state too.
  return (
    <div
      data-testid="screen-camera"
      data-mode={mode}
      data-scheme={mode === 'staff' ? 'base' : undefined}
      className={`pointer-events-none absolute ${box.pos}`}
      // back to idle the preview fades in with it (the visit's last screen fades out over idle, App.tsx); leaving idle
      // it goes to 1 % at once, so the image never lingers over the next screen
      style={{ ...box.at, opacity, transition: mode === 'idle' ? 'opacity 450ms ease-out' : 'none' }}
    >
      <Squircle className={`relative overflow-hidden ${mode === 'idle' ? 'bg-black/40' : 'bg-obj'}`} style={{ width: box.w, height: box.h }}>
        <video ref={videoRef} playsInline muted autoPlay className="h-full w-full object-cover" style={{ transform }} />
        {mode === 'staff' && status.state === 'failed' && (
          <div data-testid="camera-failed" className="absolute inset-0 flex items-center justify-center bg-obj px-3 text-center text-body font-semibold text-on-obj">
            카메라를 다시 켜는 중이에요
          </div>
        )}
      </Squircle>
    </div>
  )
}
