import { useEffect, useState, type ReactNode } from 'react'
import type { Bitmap } from './print/bitmap'
import { PRINT, PROFILES, ACTIVE_PROFILE, labelTypeInUse } from './print/settings'
import { TRANSPORT_LABEL, type Transport } from './print/transport'
import { ORIENTATION_LABEL, ORIENTATIONS, type Orientation } from './orientation'
import { Chip } from '../ipad/screens/Chip.tsx'
import { CheckMark } from '../ipad/ui/Own.tsx'
import { Squircle } from '../ipad/ui/Squircle.tsx'

export interface LogEntry { at: string; key: string; serial: number; kind: string; detail: string; ms?: number }

interface Props {
  printer: { connect(): Promise<void>; isConnected(): boolean }
  connection: { transport(): Transport; setTransport(t: Transport): Promise<void>; available(t: Transport): boolean; rollLabelType(): number | undefined }
  printEnabled: boolean
  onPrintEnabled(v: boolean): void
  orientation: Orientation
  orientationApplied: boolean
  onOrientation(o: Orientation): void
  lastBitmap: Bitmap | null
  log: LogEntry[]
  onClose(): void
  renderBitmap(b: Bitmap): ReactNode
}

export function Staff({ printer, connection, printEnabled, onPrintEnabled, orientation, orientationApplied, onOrientation, lastBitmap, log, onClose, renderBitmap }: Props) {
  const [connected, setConnected] = useState(printer.isConnected())
  const [connecting, setConnecting] = useState(false)
  const [transport, setTransport] = useState<Transport>(connection.transport())
  const [error, setError] = useState('')
  const [rollLabelType, setRollLabelType] = useState(connection.rollLabelType())
  useEffect(() => {
    const id = setInterval(() => {
      setConnected(printer.isConnected())
      setRollLabelType(connection.rollLabelType())
    }, 1000)
    return () => clearInterval(id)
  }, [printer, connection])

  async function connect() {
    setError('')
    setConnecting(true)
    try {
      await printer.connect()
      setConnected(printer.isConnected())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setConnecting(false)
    }
  }

  async function choose(t: Transport) {
    setError('')
    await connection.setTransport(t)
    setTransport(connection.transport())
    setConnected(printer.isConnected())
  }

  function toggle() {
    if (printEnabled) return onPrintEnabled(false)
    if (window.confirm('디자이너가 시험 출력을 허락했나요? 켜면 출력하기가 실제로 프린터에 보내요.')) onPrintEnabled(true)
  }

  const p = PROFILES[ACTIVE_PROFILE]
  const { labelType, fromRoll } = labelTypeInUse(rollLabelType, PRINT.labelType)
  const labelTypeShown = `${labelType} (${fromRoll ? 'from the roll' : 'roll tag not read'})`
  // The iPad's staff look (screens/StaffLayer.tsx, Chip without a pair): a lemon card over a translucent burgundy, its
  // choices periwinkle and burgundy when picked; × closes, as the iPad's pickers do.
  return (
    <div role="dialog" aria-label="직원 화면" data-scheme="base" className="fixed inset-0 z-50 overflow-y-auto bg-burgundy/20 p-8">
      <Squircle className="pad-popup mx-auto max-w-[720px] bg-cream text-burgundy">
        <div className="flex items-start justify-between">
          <h2 className="text-title font-semibold leading-none">직원 화면</h2>
          <button type="button" aria-label="닫기" className="-mr-6 -mt-6 flex h-[88px] w-[88px] items-center justify-center font-pyeojin text-[54px] font-bold leading-none" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <section className="mt-object grid gap-4">
          <p className="text-heading font-semibold">프린터 · {connected ? `연결됨 (${TRANSPORT_LABEL[transport]})` : '연결 안 됨'}</p>
          <div className="flex gap-4" role="group" aria-label="연결 방식">
            {(['usb', 'bluetooth'] as const).map((t) => (
              <Chip
                key={t}
                selected={transport === t}
                small
                className={`flex-1 ${connecting || !connection.available(t) ? 'pointer-events-none opacity-40' : ''}`}
                onPress={() => choose(t)}
                data-testid={`transport-${t}`}
              >
                {TRANSPORT_LABEL[t]}
                {connection.available(t) ? '' : ' (이 브라우저는 안 돼요)'}
              </Chip>
            ))}
          </div>
          <Squircle
            as="button"
            className={`flex min-h-[96px] items-center px-8 text-left text-body font-semibold ${connecting || connected ? 'pointer-events-none bg-lavender opacity-60' : 'bg-burgundy text-cream active:opacity-80'}`}
            onClick={connecting || connected ? undefined : connect}
            data-testid="connect"
          >
            {connecting
              ? '연결 중…'
              : connected
                ? `연결됨 (${TRANSPORT_LABEL[transport]})`
                : transport === 'usb'
                  ? '프린터 연결 (USB, 처음 한 번은 크롬에서 포트 선택)'
                  : '프린터 연결 (블루투스, 목록에서 B21 Pro 선택)'}
          </Squircle>
          {transport === 'bluetooth' && !connected && (
            <p className="text-caption">프린터 전원을 켜 두세요. 새로고침한 뒤에는 프린터 연결을 한 번 더 눌러야 할 수 있어요.</p>
          )}
          {error && <p className="text-caption font-semibold">{error}</p>}
          <button
            type="button"
            role="checkbox"
            aria-checked={printEnabled}
            className="flex min-h-[88px] items-center gap-5 text-left text-body font-semibold active:opacity-70"
            onClick={toggle}
            data-testid="print-enabled"
          >
            <CheckMark checked={printEnabled} size={56} />
            <span>출력 허용 {printEnabled ? '켜짐: 출력하기가 실제로 출력해요' : '꺼짐: 연습 모드'}</span>
          </button>
          <p className="text-caption">
            {PRINT.printTask} · density {PRINT.density} · speed {PRINT.speed} · label type {labelTypeShown} · threshold {PRINT.threshold} · {p.width}×{p.height} · offset {p.offset.x}/{p.offset.y} inner · {PRINT.direction}
          </p>
        </section>

        <section className="mt-section">
          <h3 id="orientation-heading" className="text-heading font-semibold">화면 방향</h3>
          <div className="mt-object flex gap-4" role="group" aria-labelledby="orientation-heading">
            {ORIENTATIONS.map((o) => (
              <Chip key={o} selected={orientation === o} small className="flex-1" onPress={() => onOrientation(o)} data-testid={`orientation-${o}`}>
                {ORIENTATION_LABEL[o]}
              </Chip>
            ))}
          </div>
          {!orientationApplied && <p className="mt-4 text-caption">이 화면에서는 방향 설정이 적용되지 않아요. 홈 화면에 설치한 앱에서만 돼요.</p>}
        </section>

        <section className="mt-section">
          <h3 className="text-heading font-semibold">마지막으로 보낸(또는 보낼) 그림</h3>
          <div className="mt-object">{lastBitmap ? renderBitmap(lastBitmap) : <p className="text-body">아직 없어요</p>}</div>
        </section>

        <section className="mt-section">
          <h3 className="text-heading font-semibold">기록</h3>
          <ul className="mt-object grid gap-1 text-caption">
            {log.length === 0 && <li>아직 없어요</li>}
            {log.map((l, i) => (
              <li key={i}>
                {l.at} · No. {String(l.serial).padStart(4, '0')} · {l.key} · {l.kind}{l.ms !== undefined ? ` · ${(l.ms / 1000).toFixed(1)}초` : ''}{l.detail ? ` · ${l.detail}` : ''}
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-section text-caption">Printing by niimbluelib (MIT) · MultiMote</p>
      </Squircle>
    </div>
  )
}
