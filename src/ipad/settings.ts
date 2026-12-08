// Staff settings for this iPad (saved in localStorage). Task 1 adds DEFAULTS, loadSettings and saveSettings.

export interface Settings {
  /** Camera zoom, 1–10 (Safari on the iPad Pro). */
  zoom: number
  /** Share of the frame's width and height decoded, centred, 0.4–1. */
  roi: number
  /** Rotate the whole app 180° (only if Safari ever shows it upside down). */
  flip: boolean
  /** Seconds without a touch before the app returns to idle, 30–600. */
  idleSeconds: number
  /**
   * Show the camera image to visitors too (staff panel, 카메라 보이기). Off: it is painted at 1 % (CameraLayer.tsx).
   * The fallback if the 1 % video ever stops reading on the iPad: a fully shown video is what read there (12/06).
   */
  preview: boolean
  /**
   * The camera preview (idle, the staff panel, and 카메라 보이기) drawn as a mirror: a visitor who moves the label left
   * sees it move left. On (DEFAULTS): the front camera's frames are not mirrored (the spike decoded them as they are).
   */
  previewMirror: boolean
  /**
   * The camera preview turned 180°. Off (DEFAULTS): Safari turns the camera's frames to the page's orientation (the
   * spike, upside down: portrait-secondary, frames upright), and 화면 뒤집기 turns the preview with the whole page. Only
   * for an iPad where the visitor's own face shows upside down in the idle preview.
   */
  previewTurn: boolean
}

export const SETTINGS_KEY = 'curlown.ipad.settings'

/**
 * Zoom 4 and the whole frame (12/06). On the real iPad the printed label (QR 9.8 mm, 29 modules, the spike's G) read
 * at zoom 4 and not at 5 where staff held it. Zoom 4 widens the view by a quarter, so the QR fits the frame from
 * closer and needs less aiming; reading the whole frame (1.0, not 0.8) adds the edges too. Decoding the whole 720x1280
 * frame costs about 3 ms in Node against 2 ms for 0.8 (the spike measured 2–6 ms per 432x768 crop on the iPad).
 */
export const DEFAULTS: Settings = { zoom: 4, roi: 1, flip: false, idleSeconds: 90, preview: false, previewMirror: true, previewTurn: false }

/**
 * The staff panel's [설정 초기화]: zoom, read area and idle time go back to DEFAULTS. 화면 뒤집기, 카메라 보이기 and the
 * preview's mirror and turn stay as they are: they are how this iPad is set up (it stands upside down; it may need the
 * camera shown to read).
 */
export function resetSettings(s: Settings): Settings {
  return { ...DEFAULTS, flip: s.flip, preview: s.preview, previewMirror: s.previewMirror, previewTurn: s.previewTurn }
}

const num = (v: unknown, fallback: number, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback

/** Reads the saved settings. Anything missing or broken falls back to the defaults; numbers are clamped into range. */
export function loadSettings(storage: Pick<Storage, 'getItem'>): Settings {
  let raw: unknown
  try {
    const text = storage.getItem(SETTINGS_KEY)
    raw = text ? JSON.parse(text) : null
  } catch {
    return { ...DEFAULTS }
  }
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    zoom: num(o.zoom, DEFAULTS.zoom, 1, 10),
    roi: num(o.roi, DEFAULTS.roi, 0.4, 1),
    flip: o.flip === true,
    preview: o.preview === true,
    previewMirror: o.previewMirror !== false,
    previewTurn: o.previewTurn === true,
    idleSeconds: num(o.idleSeconds, DEFAULTS.idleSeconds, 30, 600),
  }
}

export function saveSettings(storage: Pick<Storage, 'setItem'>, s: Settings): void {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(s))
  } catch {
    // Private mode or a full store: the settings just do not persist.
  }
}
