// Turns a result into a print: load the pre-rendered label, stamp the number, build the exact bitmap
// NiimBlue would send (threshold 110, inner offset), and only when printing is allowed send it.
// The printer client is injected, so this file never imports niimbluelib (see niimbot.ts).

import { labelUrl } from '../result.ts'
import { prepare, type Bitmap } from './bitmap.ts'
import type { StageProgress } from './progress.ts'
import { ACTIVE_PROFILE, PRINT, PRINT_TIMEOUT_MS, PROFILES } from './settings.ts'

export interface PrintClient {
  isConnected(): boolean
  connect(): Promise<void>
  print(encoded: unknown, opts: typeof PRINT, onProgress?: (p: StageProgress) => void): Promise<void>
  /** Abandon the running job (close the port) so its pending sends fail and it settles. */
  abort?(): void | Promise<void>
  /** Reconnect without a user gesture when the browser remembers the printer; true when connected. */
  reconnect?(): Promise<boolean>
}

export interface PrinterDeps {
  loadBitmap(url: string): Promise<Bitmap>
  client: PrintClient
  encode(b: Bitmap): unknown
  timeoutMs?: number
  /** Draw the per-print number onto the label (before threshold and offset). */
  stamp?: (b: Bitmap, serial: number) => Bitmap
}

export type PrintResult =
  | { kind: 'printed'; bitmap: Bitmap }
  | { kind: 'dry'; bitmap: Bitmap }
  | { kind: 'error'; reason: 'not-connected' | 'timeout' | 'failed'; message?: string; bitmap?: Bitmap }
  | { kind: 'busy' }

const TIMEOUT = Symbol('timeout')

export function createPrinter(deps: PrinterDeps) {
  let busy = false
  /** A job that timed out but has not settled yet: no new job may start until it does. */
  let inflight: Promise<void> | null = null
  let connecting: Promise<void> | null = null
  const timeoutMs = deps.timeoutMs ?? PRINT_TIMEOUT_MS

  async function printLabel(key: string, enabled: boolean, serial?: number, onProgress?: (p: StageProgress) => void): Promise<PrintResult> {
    if (busy || inflight) return { kind: 'busy' }
    busy = true
    try {
      let bitmap: Bitmap
      try {
        let label = await deps.loadBitmap(labelUrl(key))
        if (serial !== undefined && deps.stamp) label = deps.stamp(label, serial)
        bitmap = prepare(label, PROFILES[ACTIVE_PROFILE])
      } catch (e) {
        return { kind: 'error', reason: 'failed', message: e instanceof Error ? e.message : String(e) }
      }
      if (!enabled) return { kind: 'dry', bitmap }
      if (!deps.client.isConnected() && deps.client.reconnect) await deps.client.reconnect().catch(() => false)
      if (!deps.client.isConnected()) return { kind: 'error', reason: 'not-connected', bitmap }

      const job = Promise.resolve().then(() => deps.client.print(deps.encode(bitmap), PRINT, onProgress))
      const settled = job.then(() => {}, () => {})
      let timer: ReturnType<typeof setTimeout> | undefined
      const timeout = new Promise<typeof TIMEOUT>((r) => { timer = setTimeout(() => r(TIMEOUT), timeoutMs) })
      try {
        const outcome = await Promise.race([job, timeout])
        if (outcome === TIMEOUT) {
          inflight = settled.finally(() => { inflight = null })
          await Promise.resolve(deps.client.abort?.()).catch(() => {})
          return { kind: 'error', reason: 'timeout', bitmap }
        }
        return { kind: 'printed', bitmap }
      } catch (e) {
        return { kind: 'error', reason: 'failed', message: e instanceof Error ? e.message : String(e), bitmap }
      } finally {
        clearTimeout(timer)
      }
    } finally {
      busy = false
    }
  }

  /** One connect at a time; nothing to do when already connected (reconnecting would kill a running job). */
  function connect(): Promise<void> {
    if (deps.client.isConnected()) return Promise.resolve()
    connecting ??= deps.client.connect().finally(() => { connecting = null })
    return connecting
  }

  return { printLabel, connect, isConnected: () => deps.client.isConnected() }
}
