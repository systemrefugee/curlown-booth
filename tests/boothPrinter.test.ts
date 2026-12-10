import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPrinter, type PrintClient } from '../src/booth/print/printer.ts'
import { stampNumber, type DigitAtlas } from '../src/booth/print/number.ts'
import type { Bitmap } from '../src/booth/print/bitmap.ts'
import { PRINT } from '../src/booth/print/settings.ts'

const white = (w: number, h: number): Bitmap => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(255) })
const isBlack = (b: Bitmap, x: number, y: number) => b.data[(y * b.width + x) * 4] === 0

function fakeClient(opts: { connected?: boolean; print?: () => Promise<void> } = {}) {
  const calls: unknown[][] = []
  const client: PrintClient = {
    isConnected: () => opts.connected ?? true,
    connect: async () => { calls.push(['connect']) },
    print: async (_encoded, o) => { calls.push(['print', o]); await (opts.print?.() ?? Promise.resolve()) },
  }
  return { client, calls }
}

function setup(client: PrintClient, extra: { timeoutMs?: number } = {}) {
  const loaded: string[] = []
  const printer = createPrinter({
    client,
    loadBitmap: async (url) => { loaded.push(url); return white(632, 1015) },
    encode: (b) => b,
    ...extra,
  })
  return { printer, loaded }
}

test('disabled: returns the dry bitmap and never touches the client', async () => {
  const { client, calls } = fakeClient()
  const { printer, loaded } = setup(client)
  const r = await printer.printLabel('W13-L', false)
  assert.equal(r.kind, 'dry')
  assert.deepEqual(loaded, ['/labels/W13-L.png'])
  assert.deepEqual(calls, [])
  if (r.kind === 'dry') assert.equal(r.bitmap.width, 632)
})

test('enabled and connected: one print with the screenshot options', async () => {
  const { client, calls } = fakeClient()
  const r = await setup(client).printer.printLabel('W13-L', true)
  assert.equal(r.kind, 'printed')
  assert.deepEqual(calls, [['print', { printTask: 'D110M_V4', density: 3, speed: 0, labelType: 2, totalPages: 1, threshold: 110, direction: 'top' }]])
  assert.deepEqual(calls[0][1], PRINT)
})

test('progress from the client reaches the caller', async () => {
  const client: PrintClient = { isConnected: () => true, connect: async () => {}, print: async (_e, _o, onProgress) => onProgress?.({ stage: 'send', fraction: 0.5 }) }
  const seen: unknown[] = []
  await setup(client).printer.printLabel('W13-L', true, undefined, (p) => seen.push(p))
  assert.deepEqual(seen, [{ stage: 'send', fraction: 0.5 }])
})

test('printLabel returns not-connected', async () => {
  const { client, calls } = fakeClient({ connected: false })
  const r = await setup(client).printer.printLabel('W13-L', true)
  assert.deepEqual(r.kind === 'error' && r.reason, 'not-connected')
  assert.deepEqual(calls, [])
})

test('second call while busy returns busy', async () => {
  let release!: () => void
  const { client } = fakeClient({ print: () => new Promise<void>((r) => { release = r }) })
  const { printer } = setup(client)
  const first = printer.printLabel('W13-L', true)
  await new Promise((r) => setTimeout(r, 10))
  assert.equal((await printer.printLabel('C22-L', true)).kind, 'busy')
  release()
  assert.equal((await first).kind, 'printed')
})

test('a failing print reports failed with the message', async () => {
  const { client } = fakeClient({ print: () => Promise.reject(new Error('label not detected')) })
  const r = await setup(client).printer.printLabel('W13-L', true)
  assert.equal(r.kind, 'error')
  if (r.kind === 'error') { assert.equal(r.reason, 'failed'); assert.equal(r.message, 'label not detected') }
})

test('the serial number is stamped before the bitmap is prepared', async () => {
  const { client } = fakeClient()
  const seen: number[] = []
  const printer = createPrinter({
    client, encode: (b) => b, loadBitmap: async () => white(632, 1015),
    stamp: (b, n) => { seen.push(n); return b },
  })
  await printer.printLabel('W13-L', false, 42)
  assert.deepEqual(seen, [42])
})

test('stampNumber draws four zero-padded digits at the master position', () => {
  // atlas: each digit cell is 3 × 4 with one black pixel at its top-left; every advance is 4
  const strip = white(30, 4)
  for (let d = 0; d < 10; d++) strip.data.set([0, 0, 0, 255], d * 3 * 4)
  const atlas: DigitAtlas = { cellW: 3, cellH: 4, baseline: 3, advances: Array(10).fill(4), bitmap: strip }
  const out = stampNumber(white(632, 1015), atlas, 42)
  // number origin x 518.6, baseline 72.54 → cell top y = round(72.54 - 3) = 70
  for (const x of [519, 523, 527, 531]) assert.ok(isBlack(out, x, 70), `digit at ${x}`)
  assert.equal(isBlack(out, 535, 70), false)
})

// --- final review fixes ---

test('a label that fails to load reports failed and frees the printer', async () => {
  const { client } = fakeClient()
  let n = 0
  const printer = createPrinter({ client, encode: (b) => b, loadBitmap: async () => { if (n++ === 0) throw new Error('404'); return white(632, 1015) } })
  const r = await printer.printLabel('W13-L', true)
  assert.equal(r.kind, 'error')
  if (r.kind === 'error') { assert.equal(r.reason, 'failed'); assert.equal(r.message, '404') }
  assert.equal((await printer.printLabel('W13-L', true)).kind, 'printed')
})

test('after a timeout the printer stays busy until the abandoned job settles', async () => {
  let settle!: () => void
  let calls = 0
  const client: PrintClient = {
    isConnected: () => true, connect: async () => {},
    print: () => { calls++; return calls === 1 ? new Promise<void>((r) => { settle = r }) : Promise.resolve() },
  }
  const { printer } = setup(client, { timeoutMs: 30 })
  assert.deepEqual((await printer.printLabel('W13-L', true)).kind, 'error')
  assert.equal((await printer.printLabel('W13-L', true)).kind, 'busy')
  settle()
  await new Promise((r) => setTimeout(r, 5))
  assert.equal((await printer.printLabel('W13-L', true)).kind, 'printed')
})

test('a timeout aborts the client job', async () => {
  const aborted: string[] = []
  let reject!: (e: Error) => void
  const client: PrintClient = {
    isConnected: () => true, connect: async () => {},
    print: () => new Promise<void>((_, rej) => { reject = rej }),
    abort: () => { aborted.push('abort'); reject(new Error('disconnected')) },
  }
  const { printer } = setup(client, { timeoutMs: 30 })
  const r = await printer.printLabel('W13-L', true)
  assert.deepEqual(r.kind === 'error' && r.reason, 'timeout')
  assert.deepEqual(aborted, ['abort'])
})

test('a remembered printer reconnects before printing', async () => {
  let connected = false
  const client: PrintClient = {
    isConnected: () => connected, connect: async () => {},
    reconnect: async () => { connected = true; return true },
    print: async () => {},
  }
  assert.equal((await setup(client).printer.printLabel('W13-L', true)).kind, 'printed')
})

test('connect runs once for concurrent taps and not at all when connected', async () => {
  let count = 0
  let connected = false
  let release!: () => void
  const client: PrintClient = {
    isConnected: () => connected,
    connect: () => { count++; return new Promise<void>((r) => { release = () => { connected = true; r() } }) },
    print: async () => {},
  }
  const { printer } = setup(client)
  const a = printer.connect(), b = printer.connect()
  release()
  await Promise.all([a, b])
  assert.equal(count, 1)
  await printer.connect()
  assert.equal(count, 1)
})
