import { prepareZXingModule, purgeZXingModule, readBarcodes, type ReaderOptions } from 'zxing-wasm/reader'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import type { Settings } from '../settings.ts'
import { CameraDiag } from './diag.ts'
import { findKey } from './findKey.ts'
import type { Found, Frame, Pt } from './guide.ts'
import { Health, MOTION_THRESHOLD, decodeEvery, isDeadSample, lumaDiff, meanLuma } from './motion.ts'
import { RestartPolicy, withTimeout } from './restart.ts'

export interface CameraStatus {
  state: 'starting' | 'live' | 'failed'
  message?: string
  lastText?: string
  zoom?: number
  zoomRange?: [number, number]
  video?: [number, number]
  /** Restarts in a row without a sustained healthy period (0 when the camera is fine). */
  attempt?: number
  decoder?: 'loading' | 'ready' | 'failed'
}

interface Options {
  /** Every decoded frame: what was read and what was only seen, and where (CameraLayer gates the reads and guides). */
  onFrame(f: Frame): void
  onStatus(s: CameraStatus): void
  getSettings(): Settings
}

// returnErrors: a QR in view that does not decode comes back too (isValid false), so the staff panel can tell "no QR in
// the frame" from "a QR too small or blurred to read" (the spike logged the same).
const READ: ReaderOptions = { formats: ['QRCode'], tryHarder: false, tryInvert: false, tryDownscale: true, maxNumberOfSymbols: 4, returnErrors: true }
const OPEN_TIMEOUT_MS = 10_000
const MUTE_MS = 2000
const SAMPLE_MS = 200
const SAMPLE_W = 160
const DECODER_RETRY_MS = 5000
/** At most one play() a second when the video pauses on its own. */
const REPLAY_MS = 1000

let wasmReady: Promise<unknown> | null = null
function loadWasm(): Promise<unknown> {
  if (!wasmReady) {
    const p = prepareZXingModule({
      overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) },
      fireImmediately: true,
    })
    // A failed load must not be cached: the next try starts over.
    wasmReady = p
    p.catch(() => {
      if (wasmReady === p) wasmReady = null
      purgeZXingModule() // forget the failed module so the next prepare really starts over
    })
  }
  return wasmReady
}

export class CameraService {
  private o: Options
  private video: HTMLVideoElement | null = null
  private stream: MediaStream | null = null
  private track: MediaStreamTrack | null = null
  private starting: Promise<void> | null = null
  /** Bumped whenever an attempt is abandoned; a stale attempt must not touch the service. */
  private gen = 0
  /** True once an open() has finished, until the stream is closed. */
  private live = false
  private policy = new RestartPolicy()
  private restartPending = false
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private muteTimer: ReturnType<typeof setTimeout> | undefined
  private decodeTimer: ReturnType<typeof setTimeout> | undefined
  private sampleTimer: ReturnType<typeof setInterval> | undefined
  private looping = false
  /** The decode loop's next step, and whether a decode is running now (wake()). */
  private tickFn: (() => void) | null = null
  private decoding = false
  private lastMotionAt = 0
  private prev: Uint8ClampedArray | null = null
  private health = new Health()
  private roiCanvas = document.createElement('canvas')
  private smallCanvas = document.createElement('canvas')
  private lastText: string | undefined
  private decoderRetryAt = 0
  private decoder: 'loading' | 'ready' | 'failed' = 'loading'
  private state: CameraStatus['state'] = 'starting'
  private message: string | undefined
  /** The one getUserMedia call that may be outstanding (e.g. a permission prompt on screen). */
  private gum: Promise<MediaStream> | null = null
  /** What the staff panel shows: decodes, frames, reads, restarts (diag.ts). */
  readonly diag = new CameraDiag()
  /** The QR outlines found in the crop now in roiCanvas (green: read, amber: seen but not read). */
  private boxes: { pts: Pt[]; valid: boolean }[] = []
  private lastReplay = 0

  constructor(o: Options) {
    this.o = o
    document.addEventListener('visibilitychange', () => this.onVisibility())
  }

  attach(video: HTMLVideoElement): void {
    this.video = video
    video.muted = true
    video.playsInline = true
    // A live camera video that pauses on its own (a browser policy, a covered or moved element) stops giving drawImage
    // new frames. Count it for the staff panel and play it again, at most once a second.
    video.addEventListener('pause', () => {
      if (!this.live || this.video !== video || document.visibilityState !== 'visible') return
      this.diag.paused()
      const now = performance.now()
      if (now - this.lastReplay < REPLAY_MS) return
      this.lastReplay = now
      void video.play().catch(() => {})
    })
  }

  /** The video element's own state, for the staff panel. */
  videoInfo(): { paused: boolean; readyState: number } | null {
    return this.video ? { paused: this.video.paused, readyState: this.video.readyState } : null
  }

  /** Milliseconds since the motion gate last saw motion, and the decode interval that gives (motion.ts). */
  cadence(): { sinceMotion: number; every: number } {
    const now = performance.now()
    return { sinceMotion: now - this.lastMotionAt, every: decodeEvery(now, this.lastMotionAt) }
  }

  /**
   * Draws exactly what the decoder saw last (the read-area crop), fitted into `target`, with the outline of every QR it
   * found. Returns false before the first decode.
   */
  drawRoi(target: HTMLCanvasElement): boolean {
    const src = this.roiCanvas
    if (!src.width || !src.height || !this.diag.c.decodes) return false
    const ctx = target.getContext('2d')
    if (!ctx) return false
    const s = Math.min(target.width / src.width, target.height / src.height)
    const w = src.width * s
    const h = src.height * s
    const x = (target.width - w) / 2
    const y = (target.height - h) / 2
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, target.width, target.height)
    ctx.drawImage(src, x, y, w, h)
    ctx.lineWidth = 3
    for (const b of this.boxes) {
      ctx.strokeStyle = b.valid ? '#1fbf5f' : '#f5a300'
      ctx.beginPath()
      b.pts.forEach((p, i) => (i ? ctx.lineTo(x + p.x * s, y + p.y * s) : ctx.moveTo(x + p.x * s, y + p.y * s)))
      ctx.closePath()
      ctx.stroke()
    }
    return true
  }

  /** Idempotent: a second call while starting or live does nothing new. */
  start(): Promise<void> {
    if (this.starting) return this.starting
    if (this.restartPending) return Promise.resolve() // a scheduled restart will do it
    if (this.live && this.track?.readyState === 'live') return Promise.resolve()
    const gen = ++this.gen
    const p = this.open(gen).then(
      () => {},
      (err) => {
        if (gen !== this.gen) return // abandoned by restart(); its replacement owns the state
        this.gen++ // abandon a timed-out open so a late result cannot resurrect it
        this.closeStream()
        this.status({ state: 'failed', message: (err as Error)?.name === 'Error' ? (err as Error).message : (err as Error)?.name })
        this.schedule()
      },
    )
    const q = p.finally(() => {
      if (this.starting === q) this.starting = null
    })
    this.starting = q
    return q
  }

  /** Stop the tracks and start again. An attempt still in flight is abandoned, not waited for. */
  restart(reason = '직원'): Promise<void> {
    this.diag.restarted(Date.now(), reason)
    clearTimeout(this.retryTimer)
    this.restartPending = false
    this.gen++
    this.starting = null
    this.closeStream()
    return this.start()
  }

  async applyZoom(z: number): Promise<void> {
    await this.track?.applyConstraints({ advanced: [{ zoom: z } as MediaTrackConstraintSet] })
    this.status({ state: 'live' })
  }

  // ------------------------------------------------------------ stream
  private status(s: CameraStatus): void {
    const t = this.track
    const settings = (t?.getSettings?.() ?? {}) as MediaTrackSettings & { zoom?: number }
    const caps = (t?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { zoom?: { min: number; max: number } }
    this.state = s.state
    this.message = s.message
    this.o.onStatus({
      attempt: this.policy.attempt,
      decoder: this.decoder,
      ...(s.state === 'live'
        ? {
            zoom: settings.zoom,
            zoomRange: caps.zoom ? [caps.zoom.min, caps.zoom.max] : undefined,
            video: this.video ? [this.video.videoWidth, this.video.videoHeight] : undefined,
          }
        : {}),
      lastText: this.lastText,
      ...s,
    })
  }

  /** Never a second getUserMedia while one is outstanding: later attempts share it. */
  private getStream(): Promise<MediaStream> {
    if (!this.gum) {
      const p = navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      const q = p.finally(() => {
        if (this.gum === q) this.gum = null
      })
      this.gum = q
    }
    return this.gum
  }

  private async open(gen: number): Promise<void> {
    if (!this.video) throw new Error('no video element')
    // The decoder loads in the background: a failed wasm must not keep the video from starting.
    void this.ensureDecoder().catch(() => {})
    this.status({ state: 'starting', message: 'waiting for camera permission' })
    // No time limit here: the operator may leave the permission prompt up.
    const stream = await this.getStream()
    // If this attempt was abandoned while waiting, the attempt that replaced it uses the same stream.
    if (gen !== this.gen) throw new Error('abandoned')
    this.status({ state: 'starting' })
    await withTimeout(this.finishOpen(gen, stream), OPEN_TIMEOUT_MS)
  }

  private async finishOpen(gen: number, stream: MediaStream): Promise<void> {
    const stale = () => gen !== this.gen
    const video = this.video!
    const track = stream.getVideoTracks()[0]
    this.stream = stream
    this.track = track
    this.live = false
    // Listen right away, so an `ended` during play() or applyConstraints() is not lost.
    track.addEventListener('ended', () => {
      if (this.track === track) this.schedule('ended')
    })
    track.addEventListener('mute', () => {
      if (this.track === track) this.armMuteTimer()
    })
    track.addEventListener('unmute', () => clearTimeout(this.muteTimer))
    video.srcObject = stream
    await video.play().catch(() => {})
    if (stale()) throw new Error('abandoned')
    try {
      await track.applyConstraints({ advanced: [{ zoom: this.o.getSettings().zoom } as MediaTrackConstraintSet] })
    } catch {
      // No zoom on this camera: keep going at 1x.
    }
    if (stale()) throw new Error('abandoned')
    if (track.readyState !== 'live') throw new Error('track ended')
    this.live = true
    this.health.reset(performance.now())
    this.policy.streamRestarted()
    this.prev = null
    this.lastMotionAt = performance.now()
    this.runLoops()
    this.status({ state: 'live' })
  }

  private closeStream(): void {
    clearTimeout(this.muteTimer)
    this.live = false
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.track = null
    if (this.video) this.video.srcObject = null
  }

  /** Restart after the backoff delay (or at once). Only one is ever pending. */
  private schedule(reason?: string, immediate = false): void {
    if (this.restartPending) return
    this.restartPending = true
    if (reason) this.status({ state: 'failed', message: reason })
    const why = reason ?? this.message ?? 'error'
    this.retryTimer = setTimeout(() => void this.restart(why), immediate ? 0 : this.policy.nextDelay())
  }

  private armMuteTimer(): void {
    clearTimeout(this.muteTimer)
    if (document.visibilityState !== 'visible') return // iOS mutes capture in the background; that is not a failure
    this.muteTimer = setTimeout(() => {
      if (document.visibilityState === 'visible' && this.track?.muted) this.schedule('muted')
    }, MUTE_MS)
  }

  private onVisibility(): void {
    if (document.visibilityState !== 'visible') {
      clearTimeout(this.muteTimer)
      return
    }
    if (this.starting) return // an attempt is already in flight
    this.health.reset(performance.now())
    this.prev = null
    if (!this.track || this.track.readyState !== 'live') {
      // A dead track on return: drop any backoff wait and restart once, right away.
      void this.restart('back from the background')
    } else if (this.track.muted) this.armMuteTimer() // give it 2 s to recover, then restart
  }

  // ------------------------------------------------------------ loops
  private runLoops(): void {
    if (this.looping) return
    this.looping = true
    this.sampleTimer = setInterval(() => this.sample(), SAMPLE_MS)
    const tick = async () => {
      const t0 = performance.now()
      this.decoding = true
      try {
        await this.decodeOnce()
      } catch {
        // A bad frame must never stop the loop.
      } finally {
        this.decoding = false
      }
      this.decodeTimer = setTimeout(this.tickFn!, Math.max(0, decodeEvery(performance.now(), this.lastMotionAt) - (performance.now() - t0)))
    }
    this.tickFn = () => void tick()
    void tick()
  }

  /**
   * Motion after a quiet spell (a label coming into a still view): decode now, not at the slow cadence's next tick up to
   * a second away (12/06: a label shown again read up to a second late).
   */
  private wake(): void {
    if (!this.looping || this.decoding || !this.tickFn) return
    clearTimeout(this.decodeTimer)
    this.decodeTimer = setTimeout(this.tickFn, 0)
  }

  private ready(): HTMLVideoElement | null {
    const v = this.video
    return v && this.track?.readyState === 'live' && v.readyState >= 2 && v.videoWidth > 0 ? v : null
  }

  private sample(): void {
    if (!this.live || this.starting || document.visibilityState !== 'visible') return
    const now = performance.now()
    const v = this.ready()
    let mean = 0
    let diff = 0 // no frames at all counts as dead
    const noFrames = !v
    if (v) {
      const c = this.smallCanvas
      c.width = SAMPLE_W
      c.height = Math.round((SAMPLE_W * v.videoHeight) / v.videoWidth)
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(v, 0, 0, c.width, c.height)
      const data = ctx.getImageData(0, 0, c.width, c.height).data
      diff = this.prev && this.prev.length === data.length ? lumaDiff(this.prev, data) : MOTION_THRESHOLD
      this.prev = data
      mean = meanLuma(data)
      if (diff >= MOTION_THRESHOLD) {
        const quiet = decodeEvery(now, this.lastMotionAt) > 120
        this.lastMotionAt = now
        if (quiet) this.wake()
      }
    }
    this.diag.sampled(Date.now(), diff > 0)
    this.health.push(now, mean, diff)
    this.policy.observe(now, !isDeadSample(mean, diff))
    if (this.health.shouldRestart(now)) {
      this.health.reset(now)
      this.schedule(noFrames ? 'no frames' : 'frozen')
    }
  }

  private ensureDecoder(): Promise<unknown> {
    if (this.decoder !== 'ready') this.setDecoder('loading')
    return loadWasm().then(
      (r) => (this.setDecoder('ready'), r),
      (e) => {
        this.setDecoder('failed')
        throw e
      },
    )
  }

  private setDecoder(d: 'loading' | 'ready' | 'failed'): void {
    if (this.decoder === d) return
    this.decoder = d
    this.status({ state: this.state, message: this.message })
  }

  private async decodeOnce(): Promise<void> {
    const v = this.ready()
    if (!v || performance.now() < this.decoderRetryAt) return
    try {
      await this.ensureDecoder()
    } catch {
      this.decoderRetryAt = performance.now() + DECODER_RETRY_MS
      return
    }
    const t0 = performance.now()
    const roi = Math.min(1, Math.max(0.4, this.o.getSettings().roi))
    const sw = Math.round(v.videoWidth * roi)
    const sh = Math.round(v.videoHeight * roi)
    const c = this.roiCanvas
    c.width = sw
    c.height = sh
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(v, Math.round((v.videoWidth - sw) / 2), Math.round((v.videoHeight - sh) / 2), sw, sh, 0, 0, sw, sh)
    this.boxes = []
    const results = await readBarcodes(ctx.getImageData(0, 0, sw, sh), READ)
    const found: Found[] = results.map((r) => ({
      valid: r.isValid,
      key: r.isValid ? findKey(r.text) : null,
      pts: [r.position.topLeft, r.position.topRight, r.position.bottomRight, r.position.bottomLeft],
      version: r.version,
    }))
    const valid = results.filter((r) => r.isValid)
    this.boxes = found.map((f) => ({ pts: f.pts as Pt[], valid: f.valid }))
    this.diag.decoded(
      Date.now(),
      performance.now() - t0,
      valid.map((r) => r.text),
      found.filter((f) => f.valid).map((f) => f.key),
      results.length - valid.length,
    )
    for (const r of valid)
      if (r.text !== this.lastText) {
        this.lastText = r.text
        this.status({ state: 'live' })
      }
    this.o.onFrame({ w: sw, h: sh, found })
  }
}
