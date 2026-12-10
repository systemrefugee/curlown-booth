// Browser-only adapters: the NIIMBOT client over USB (Web Serial) or Bluetooth (Web Bluetooth), canvas
// encoding, and image loading. Printing by niimbluelib (MIT) · MultiMote — https://github.com/MultiMote/niimbluelib

import {
  ImageEncoder,
  LabelType,
  NiimbotBluetoothClient,
  NiimbotSerialClient,
  PageColorType,
  type NiimbotAbstractClient,
  type PrintPacketProgressEvent,
  type PrintProgressEvent,
  type PrintTaskName,
} from '@mmote/niimbluelib'
import type { Bitmap } from './bitmap.ts'
import type { DigitAtlas } from './number.ts'
import type { StageProgress } from './progress.ts'
import type { PRINT } from './settings.ts'
import { runPrintTask, type TaskLike } from './sequence.ts'
import type { Transport, TransportClient } from './transport.ts'

/** Whether this browser offers the connection (Chrome: Web Serial for USB, Web Bluetooth for Bluetooth). */
export function transportAvailable(t: Transport): boolean {
  if (typeof navigator === 'undefined') return false
  return t === 'usb' ? 'serial' in navigator : 'bluetooth' in navigator
}

// unmeasured: the printer may answer only after it has fed the paper
const CALIBRATE_TIMEOUT_MS = 10000

async function calibrateLabelPosition(client: NiimbotAbstractClient, onProgress?: (p: StageProgress) => void) {
  onProgress?.({ stage: 'calibrate', fraction: 0 })
  client.protocol.setPacketTimeout(CALIBRATE_TIMEOUT_MS)
  try {
    if (!(await client.protocol.labelPositioningCalibration(1))) throw new Error('refused')
  } finally {
    client.protocol.setDefaultPacketTimeout()
  }
  onProgress?.({ stage: 'calibrate', fraction: 1 })
}

async function printWith(client: NiimbotAbstractClient, encoded: unknown, o: typeof PRINT, onProgress?: (p: StageProgress) => void) {
  const task = client.protocol.newPrintTask(o.printTask as PrintTaskName, {
    totalPages: o.totalPages,
    density: o.density,
    speed: o.speed,
    labelType: o.labelType as LabelType,
    pageColor: PageColorType.SingleColor,
    statusPollIntervalMs: 100,
    statusTimeoutMs: 8000,
  })
  const reportSent = (e: PrintPacketProgressEvent) => onProgress?.({ stage: 'send', fraction: e.progress / 100 })
  const reportPaper = (e: PrintProgressEvent) => onProgress?.({ stage: 'paper', fraction: (e.pagePrintProgress + e.pageFeedProgress) / 200 })
  client.on('printpacketprogress', reportSent)
  client.on('printprogress', reportPaper)
  try {
    await runPrintTask(
      task as unknown as TaskLike,
      client,
      encoded,
      () => calibrateLabelPosition(client, onProgress),
      (e) => onProgress?.({ stage: 'calibrate', fraction: 1, failure: e instanceof Error ? e.message : String(e) }),
    )
  } finally {
    client.off('printpacketprogress', reportSent)
    client.off('printprogress', reportPaper)
  }
}

function usbClient(): TransportClient {
  const client = new NiimbotSerialClient()
  const authorizedPort = async () => (await navigator.serial.getPorts())[0]
  return {
    isConnected: () => client.isConnected(),
    /** Needs a tap the first time (Chrome's port picker); later the remembered port connects without one. */
    async connect() {
      const port = await authorizedPort()
      await client.connect(port ? { authorizedPort: port } : undefined)
    },
    /** No tap: connects only if Chrome already remembers a port for this page. */
    async reconnect() {
      if (client.isConnected()) return true
      const port = await authorizedPort()
      if (!port) return false
      await client.connect({ authorizedPort: port })
      return client.isConnected()
    },
    /** Close the port so a stuck job's pending sends fail and the job settles. */
    async abort() {
      await client.disconnect().catch(() => {})
    },
    disconnect: () => client.disconnect().catch(() => {}),
    print: (encoded, o, onProgress) => printWith(client, encoded, o, onProgress),
  }
}

function bluetoothClient(): TransportClient {
  const client = new NiimbotBluetoothClient()
  /** Devices this page was allowed before; Chrome lists them only with its new Web Bluetooth permissions. */
  const knownDevice = async (): Promise<BluetoothDevice | undefined> => {
    if (typeof navigator.bluetooth?.getDevices !== 'function') return undefined
    try {
      const devices = await navigator.bluetooth.getDevices()
      return devices.find((d) => /B21/i.test(d.name ?? '')) ?? devices[0]
    } catch {
      return undefined
    }
  }
  return {
    isConnected: () => client.isConnected(),
    /** A tap opens Chrome's Bluetooth list (NIIMBOT printers only); pick the B21 Pro. */
    async connect() {
      await client.connect()
    },
    /** No tap: only works if Chrome remembers the printer for this page (see knownDevice). */
    async reconnect() {
      if (client.isConnected()) return true
      const device = await knownDevice()
      if (!device) return false
      await client.connect({ authorizedDevice: device })
      return client.isConnected()
    },
    async abort() {
      await client.disconnect().catch(() => {})
    },
    disconnect: () => client.disconnect().catch(() => {}),
    print: (encoded, o, onProgress) => printWith(client, encoded, o, onProgress),
  }
}

export function createNiimbotClient(t: Transport): TransportClient {
  return t === 'usb' ? usbClient() : bluetoothClient()
}

export function bitmapToCanvas(b: Bitmap): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = b.width
  canvas.height = b.height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(b.data), b.width, b.height), 0, 0)
  return canvas
}

export function canvasEncode(b: Bitmap): unknown {
  return ImageEncoder.encodeCanvas(bitmapToCanvas(b), PageColorType.SingleColor, 'top')
}

export async function loadBitmapFromUrl(url: string): Promise<Bitmap> {
  const img = await createImageBitmap(await (await fetch(url)).blob())
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, img.width, img.height)
  ctx.drawImage(img, 0, 0)
  const { data } = ctx.getImageData(0, 0, img.width, img.height)
  return { width: img.width, height: img.height, data }
}

export async function loadDigitAtlas(): Promise<DigitAtlas> {
  const meta = await (await fetch('/labels/digits.json')).json()
  return { ...meta, bitmap: await loadBitmapFromUrl('/labels/digits.png') }
}
