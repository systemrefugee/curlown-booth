// The printer connection is USB (Web Serial) or Bluetooth (Web Bluetooth). Staff choose one in the staff
// panel; everything else (print sequence, settings, timeout) is the same for both. Pure, so it is tested
// without a browser.
import type { PrintClient } from './printer.ts'

export type Transport = 'usb' | 'bluetooth'

export const TRANSPORT_LABEL: Record<Transport, string> = { usb: 'USB', bluetooth: '블루투스' }

export interface TransportClient extends PrintClient {
  disconnect?(): Promise<void>
  /** The loaded roll's label type from its RFID tag; undefined when none was read. */
  rollLabelType(): number | undefined
}

export interface SwitchableClient extends PrintClient {
  transport(): Transport
  /** Switch transport: the old connection is closed and the choice remembered. Same choice: nothing changes. */
  setTransport(t: Transport): Promise<void>
  /** Whether this browser offers the transport at all (e.g. Bluetooth needs Web Bluetooth). */
  available(t: Transport): boolean
  rollLabelType(): number | undefined
}

export function createSwitchableClient(
  make: Record<Transport, () => TransportClient>,
  initial: Transport,
  opts: { available?: (t: Transport) => boolean; remember?: (t: Transport) => void } = {},
): SwitchableClient {
  const available = opts.available ?? (() => true)
  const made: Partial<Record<Transport, TransportClient>> = {}
  let current: Transport = initial
  const client = (): TransportClient | null => {
    if (!available(current)) return null
    made[current] ??= make[current]()
    return made[current]!
  }
  const unsupported = () => new Error(`이 브라우저는 ${TRANSPORT_LABEL[current]} 연결을 지원하지 않아요`)

  return {
    transport: () => current,
    available,
    async setTransport(t) {
      if (t === current) return
      const old = made[current]
      if (old?.isConnected()) await (old.disconnect ?? old.abort)?.call(old)
      current = t
      opts.remember?.(t)
    },
    isConnected: () => client()?.isConnected() ?? false,
    rollLabelType: () => client()?.rollLabelType(),
    async connect() {
      const c = client()
      if (!c) throw unsupported()
      await c.connect()
    },
    async print(encoded, o, onProgress) {
      const c = client()
      if (!c) throw unsupported()
      await c.print(encoded, o, onProgress)
    },
    async abort() {
      await client()?.abort?.()
    },
    async reconnect() {
      const c = client()
      return c?.reconnect ? c.reconnect() : false
    },
  }
}
