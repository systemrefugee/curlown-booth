import { useContext, useEffect, useRef, useState } from 'react'
import { ago, closedText, gateText, parseText, spotText } from '../camera/diag.ts'
import { AppContext } from '../context.ts'
import { resetSettings } from '../settings.ts'
import { checkForUpdate, offlineReady } from '../sw-client.ts'
import { useIdle } from '../useIdle.ts'
import { Button } from '../ui/Button.tsx'
import { setCameraBus, useCameraBus } from './cameraBus.ts'
import { Chip } from './Chip.tsx'
import type { ScreenProps } from './types.ts'

const ROIS = [0.6, 0.7, 0.8, 1.0]
const IDLE_SECONDS = [30, 60, 90, 120]
const CLOSE_AFTER_S = 60
const STATE_KO = { starting: '켜는 중', live: '켜짐', failed: '꺼짐' } as const
const DECODER_KO = { loading: '준비 중', ready: '준비됨', failed: '실패' } as const
const VERSION: string = import.meta.env.VITE_VERSION ?? 'dev'
/** The read-area thumbnail: 9:16 like the upside-down iPad's 720x1280 frame, drawn at 2x. */
const THUMB = { w: 180, h: 320 }
/**
 * Where to hold the label (12/06). The spike's real reads of this QR (9.8 mm, 29 modules) had it 250–330 px across the
 * 720 px frame: a third to a half of the thumbnail's width. At zoom 4 that is roughly 5–8 cm from the camera.
 */
const HINT = '라벨 오른쪽 아래의 QR을 화면 아래 가운데 카메라 바로 앞, 약 5–8 cm에 대 주세요. 오른쪽 그림에서 QR이 폭의 ⅓–½이고 초록 테두리가 생기면 읽은 거예요.'

const UPDATE_TEXT = {
  updated: '새 버전으로 바꾸는 중이에요',
  none: '최신 버전이에요.',
  offline: '인터넷 연결이 없어요.',
  failed: '업데이트를 못 받았어요. 잠시 뒤 다시 눌러 주세요.',
} as const

/**
 * How to check the idle preview on the iPad (settings.ts: previewMirror, previewTurn). Defaults: a mirror, not turned.
 */
const PREVIEW_HINT =
  '처음 화면 아래 미리보기는 거울처럼 보여야 해요: iPad 앞에 서서 라벨을 왼쪽으로 옮기면 미리보기에서도 왼쪽으로 가요. 반대로 가면 [미리보기 거울], 얼굴이 거꾸로 보이면 [미리보기 돌리기]를 눌러요.'

function Switch({ title, on, label, onPress, testId }: { title: string; on: boolean; label: string; onPress(): void; testId: string }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="px-2 text-body font-semibold">{title}</h2>
      <Chip selected={on} onPress={onPress} data-testid={testId}>
        {label}
      </Chip>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="px-2 text-body font-semibold">{title}</h2>
      <div className="flex gap-4">{children}</div>
    </section>
  )
}

/** Staff panel (a 3 s press on the wordmark): camera health, zoom, read area, flip, idle time, and the safety buttons. */
export function StaffLayer({ dispatch, open, onClose }: ScreenProps & { open: boolean; onClose(): void }) {
  const { settings, setSettings } = useContext(AppContext)
  const { service, status } = useCameraBus()
  const [update, setUpdate] = useState<keyof typeof UPDATE_TEXT | 'checking' | null>(null)
  const [offline, setOffline] = useState<boolean | null>(null)

  // The camera preview moves into the sheet while it is open.
  const session = useRef(0) // bumped on every open/close, so a late update result is dropped
  useEffect(() => {
    session.current++
    setCameraBus({ staffOpen: open })
    // closing marks the counters, opening sums up what happened while closed (diag.ts)
    service?.diag.panel(open, Date.now())
    if (!open) setUpdate(null)
  }, [open, service])
  // While open: the diagnostics tick once a second, and the thumbnail shows what the decoder saw last.
  const thumb = useRef<HTMLCanvasElement>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!open) return
    const tick = () => {
      setNow(Date.now())
      if (thumb.current) service?.drawRoi(thumb.current)
    }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [open, service])
  // Checked each time the panel opens: does a reload with the Wi-Fi off still open the app?
  useEffect(() => {
    if (!open) return
    let live = true
    setOffline(null)
    offlineReady()
      .catch(() => false)
      .then((ok) => live && setOffline(ok))
    return () => {
      live = false
    }
  }, [open])
  // A panel left open must not stay open: it shows saved settings to visitors. Touches in it re-arm the timer.
  useIdle(Math.min(CLOSE_AFTER_S, settings.idleSeconds), open, onClose)

  if (!open) return null

  const applyZoom = (zoom: number) => {
    // applyZoom() reports 'live' even when the camera is down; the saved zoom is applied when the camera starts.
    if (status.state === 'live') void service?.applyZoom(zoom).catch(() => {})
  }
  const setZoom = (z: number) => {
    const zoom = Math.min(10, Math.max(1, z))
    setSettings({ ...settings, zoom })
    applyZoom(zoom)
  }
  // [설정 초기화]: DEFAULTS (zoom 4, read area 1.0, idle 90 s). 화면 뒤집기 and 카메라 보이기 stay as they are (resetSettings).
  const reset = () => {
    const next = resetSettings(settings)
    setSettings(next)
    if (settings.zoom !== next.zoom) applyZoom(next.zoom)
  }
  const canFullscreen = typeof document.documentElement.requestFullscreen === 'function'
  const check = async () => {
    const mine = session.current
    setUpdate('checking')
    const result = await checkForUpdate().catch(() => 'failed' as const)
    if (mine === session.current) setUpdate(result)
  }

  const lines = [
    `카메라 ${STATE_KO[status.state]} · 다시 켠 횟수 ${status.attempt ?? 0} · 디코더 ${status.decoder ? DECODER_KO[status.decoder] : '-'}`,
    `영상 ${status.video ? status.video.join('×') : '-'} · 줌 ${status.zoom ?? '-'}${status.zoomRange ? ` (${status.zoomRange.join('–')})` : ''}`,
    `오프라인 준비: ${offline === null ? '확인 중' : offline ? '됨' : '안 됨'}`,
  ]
  // The camera diagnostics (diag.ts): enough for the owner to tell, on the iPad, where a label gets lost.
  const d = service?.diag
  const rate = d?.rate(now)
  const cad = service?.cadence()
  const vid = service?.videoInfo()
  const fresh = d && d.c.samples ? Math.round((100 * d.c.fresh) / d.c.samples) : 0
  const diag = d
    ? [
        `해독 ${rate!.perSec.toFixed(1)}회/초 · ${rate!.ms === null ? '-' : rate!.ms.toFixed(1)} ms/회 · 간격 ${cad ? cad.every / 1000 : '-'}초 (움직임 ${cad ? Math.round(cad.sinceMotion / 1000) : '-'}초 전) · 모두 ${d.c.decodes}회`,
        `받은 프레임 ${d.c.fresh} (새 프레임 ${fresh}%) · 마지막 새 프레임 ${ago(now, d.lastFreshAt)} · 영상 ${vid ? (vid.paused ? '멈춤' : '재생 중') : '-'} · 저절로 멈춤 ${d.c.pauses}회`,
        `마지막 읽은 값 ${d.lastRead ? `${d.lastRead.text} (${ago(now, d.lastRead.at)})` : '없음'}`,
        `해석 ${parseText(d.lastParse)}`,
        `판단 ${gateText(d.lastGate)}${d.lastGate ? ` (${ago(now, d.lastGate.at)})` : ''} · 방문 시작 ${d.c.visits}회`,
        `QR이 보였지만 못 읽음 ${ago(now, d.lastSeenAt)} (${d.c.seen}회) · 마지막 다시 켬 ${d.lastRestart ? `${d.lastRestart.reason} (${ago(now, d.lastRestart.at)})` : '없음'}`,
        spotText(d, now),
        ...closedText(d.closed, now),
      ]
    : ['카메라 서비스가 아직 없어요']

  return (
    <div data-testid="screen-staff" className="absolute inset-0 z-50 flex flex-col gap-5 overflow-y-auto overscroll-none bg-lemon-page *:shrink-0 px-12 pb-10 pt-12 text-burgundy">
      <div className="flex gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h1 className="text-title font-semibold">스태프</h1>
          <div data-testid="staff-status" className="mt-2 flex flex-col gap-1 text-caption">
            {lines.map((l) => (
              <span key={l} className="break-all">
                {l}
              </span>
            ))}
            {status.message && (
              <span data-testid="camera-message" className="break-all text-caption opacity-70">
                {status.message}
              </span>
            )}
          </div>
          <div data-testid="staff-diag" className="mt-3 flex flex-col gap-1 text-caption">
            {diag.map((l, i) => (
              <span key={i} className="break-all">
                {l}
              </span>
            ))}
          </div>
        </div>
        <div className="flex w-[420px] shrink-0 flex-col gap-3">
          {/* the camera preview (CameraLayer) sits here, top right */}
          <div className="h-[236px]" aria-hidden />
          <div className="flex items-start gap-4">
            <div className="flex flex-1 flex-col gap-1 text-right text-caption">
              <span>디코더가 보는 화면</span>
              <span className="opacity-70">1초마다 · 거울상 아님</span>
              <span className="opacity-70">초록: 읽음</span>
              <span className="opacity-70">주황: QR은 보이는데 못 읽음</span>
            </div>
            <canvas
              ref={thumb}
              data-testid="staff-roi"
              width={THUMB.w * 2}
              height={THUMB.h * 2}
              className="rounded-[16px] bg-black"
              style={{ width: THUMB.w, height: THUMB.h }}
            />
          </div>
        </div>
      </div>
      <p data-testid="staff-hint" className="text-caption font-semibold">
        {HINT}
      </p>

      <Section title={`줌 ${settings.zoom}`}>
        <Chip onPress={() => setZoom(settings.zoom - 1)} className="w-[140px]" data-testid="zoom-minus">
          −
        </Chip>
        <div className="flex flex-1 items-center justify-center text-heading font-medium">{settings.zoom}</div>
        <Chip onPress={() => setZoom(settings.zoom + 1)} className="w-[140px]" data-testid="zoom-plus">
          +
        </Chip>
      </Section>

      <Section title="읽는 영역">
        {ROIS.map((r) => (
          <Chip key={r} selected={settings.roi === r} onPress={() => setSettings({ ...settings, roi: r })} className="flex-1" data-testid={`roi-${r}`}>
            {r.toFixed(1)}
          </Chip>
        ))}
      </Section>

      {/* How this iPad is set up: kept by [설정 초기화] (settings.ts, resetSettings). */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-5">
        <Switch title="화면 뒤집기" on={settings.flip} label={settings.flip ? '뒤집힘' : '그대로'} onPress={() => setSettings({ ...settings, flip: !settings.flip })} testId="flip" />
        {/* The fallback after idle: a fully shown video is what read on the iPad (CameraLayer.tsx). Idle always shows it. */}
        <Switch
          title="방문객에게 카메라 (처음 화면 다음)"
          on={settings.preview}
          label={settings.preview ? '보임' : '숨김'}
          onPress={() => setSettings({ ...settings, preview: !settings.preview })}
          testId="preview"
        />
        <Switch
          title="미리보기 거울"
          on={settings.previewMirror}
          label={settings.previewMirror ? '거울' : '거울 아님'}
          onPress={() => setSettings({ ...settings, previewMirror: !settings.previewMirror })}
          testId="preview-mirror"
        />
        <Switch
          title="미리보기 돌리기"
          on={settings.previewTurn}
          label={settings.previewTurn ? '180° 돌림' : '그대로'}
          onPress={() => setSettings({ ...settings, previewTurn: !settings.previewTurn })}
          testId="preview-turn"
        />
      </div>
      <p data-testid="preview-hint" className="px-2 text-caption">
        {PREVIEW_HINT}
      </p>

      <Section title="대기 시간 (초)">
        {IDLE_SECONDS.map((s) => (
          <Chip key={s} selected={settings.idleSeconds === s} onPress={() => setSettings({ ...settings, idleSeconds: s })} className="flex-1" data-testid={`idle-${s}`}>
            {s}
          </Chip>
        ))}
      </Section>

      <div className="flex flex-wrap gap-4">
        <Button kind="secondary" size="m" onPress={() => void service?.restart('직원')} data-testid="camera-restart">
          카메라 다시 켜기
        </Button>
        <Button kind="secondary" size="m" onPress={() => location.reload()} data-testid="reload">
          앱 다시 불러오기
        </Button>
        {canFullscreen && (
          <Button kind="secondary" size="m" onPress={() => void document.documentElement.requestFullscreen?.()?.catch(() => {})} data-testid="fullscreen">
            전체 화면
          </Button>
        )}
        <Button
          kind="secondary"
          size="m"
          onPress={() => {
            dispatch({ type: 'timeout' })
            onClose()
          }}
          data-testid="staff-home"
        >
          처음으로
        </Button>
      </div>

      <div className="flex items-center gap-4">
        <span className="text-caption">버전 {VERSION}</span>
        <Button kind="secondary" size="m" disabled={update === 'checking'} onPress={() => void check()} data-testid="check-update">
          새 버전 확인
        </Button>
        <span data-testid="update-result" className="flex-1 text-caption">
          {update === 'checking' ? '확인하는 중이에요' : update ? UPDATE_TEXT[update] : ''}
        </span>
      </div>

      <div className="mt-auto flex items-center justify-between">
        <Button kind="secondary" size="m" onPress={reset} data-testid="settings-reset">
          설정 초기화
        </Button>
        <Button kind="primary" onPress={onClose} data-testid="staff-close">
          닫기
        </Button>
      </div>
    </div>
  )
}
