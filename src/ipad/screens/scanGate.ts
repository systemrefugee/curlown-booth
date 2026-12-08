// Which scans to ignore.
//
// The label whose visit just ended must not restart it while it is still held at the camera. Until 12/06 that was a
// flat 10 s after idle came back, whatever the visitor did: a visitor who ended a visit and showed the same label again
// got nothing for up to 10 s (the owner, 12/06: "또 다시 인식해보려고 하니까 잘 안됨"). Now the camera decides: the
// label is ignored only while it has not left the camera's view since it was last read. No QR seen for AWAY_MS (and in
// at least AWAY_FRAMES decoded frames since), it reads again at once. A label left lying in front of the camera still
// restarts after SCAN_COOLDOWN_MS, as before. Only time the camera watched counts: a gap with no decoded frames (a
// stalled camera, the app in the background) is no evidence the label went, so the wait starts again after it.
export const SCAN_COOLDOWN_MS = 10_000
export const AWAY_MS = 1500
export const AWAY_FRAMES = 3
/** Frames further apart than this leave the time between them unwatched (a still view decodes once a second). */
export const MAX_GAP_MS = 1500

/** What the camera has seen of the labels, frame by frame (sight()). */
export interface Sight {
  /** The label read last (by the camera or the test hook), or null. */
  key: string | null
  /** True once that label has been out of view (AWAY_MS and AWAY_FRAMES frames) since it was last read. */
  away: boolean
  /** Since when the camera may have seen a QR: the last frame with one, or the end of an unwatched gap. */
  lastAt: number | null
  /** Frames with no QR since lastAt. */
  empty: number
  /** The last decoded frame. */
  frameAt: number | null
}

export const NO_SIGHT: Sight = { key: null, away: true, lastAt: null, empty: 0, frameAt: null }

/**
 * One decoded frame. `qr`: any label QR in it, read or only seen (too small, blurred); `keys`: the labels read. Call it
 * after gating this frame's keys: the gate must see whether the label was away before it came back.
 */
export function sight(s: Sight, now: number, f: { qr: boolean; keys: readonly string[] }): Sight {
  if (f.qr) {
    if (!f.keys.length) return { ...s, lastAt: now, empty: 0, frameAt: now }
    const key = s.key !== null && f.keys.includes(s.key) ? s.key : f.keys[0]
    return { key, away: false, lastAt: now, empty: 0, frameAt: now }
  }
  // an unwatched gap: the label may have been there all along
  const gap = s.frameAt !== null && now - s.frameAt > MAX_GAP_MS
  const lastAt = gap && !s.away ? now : s.lastAt
  const empty = gap && !s.away ? 0 : s.empty + 1
  return { ...s, away: s.away || (empty >= AWAY_FRAMES && (lastAt === null || now - lastAt >= AWAY_MS)), lastAt, empty, frameAt: now }
}

export interface ScanContext {
  screen: string
  /** The key of the most recent visit (it stays set after the visit ends). */
  lastKey: string | null
  /** When the app last came back to idle (ms), or null if it is not idle or has not been yet. */
  idleSince: number | null
  now: number
  sight: Sight
}

/**
 * True if this scan is the label that just ended, back on idle within SCAN_COOLDOWN_MS and not out of view since it was
 * last read. A different label always starts a visit at once.
 */
export function ignoreScan(key: string, c: ScanContext): boolean {
  if (key !== c.lastKey || c.screen !== 'idle' || c.idleSince === null) return false
  if (c.now - c.idleSince >= SCAN_COOLDOWN_MS) return false
  return c.sight.key === key && !c.sight.away
}

/**
 * After [아니요] on the new-label popup, that label stays quiet while it stays at the camera: it is dropped until it
 * has been out of sight for DECLINE_QUIET_MS, or until a third label is scanned. The visitor's own label (visitKey)
 * changes nothing either way.
 */
export const DECLINE_QUIET_MS = 15_000

export interface Declined {
  key: string
  /** When the declined label was last seen (ms): the [아니요] tap, then every scan of it. */
  lastSeen: number
}

export function declinedScan(key: string, c: { declined: Declined | null; visitKey: string | null; now: number }): { drop: boolean; declined: Declined | null } {
  const d = c.declined
  if (!d || key === c.visitKey) return { drop: false, declined: d }
  if (key !== d.key) return { drop: false, declined: null }
  if (c.now - d.lastSeen < DECLINE_QUIET_MS) return { drop: true, declined: { key, lastSeen: c.now } }
  return { drop: false, declined: null }
}

export type DropReason = 'staff' | 'declined' | 'cooldown'

/**
 * Every rule in one place, with the reason a read is dropped (the staff panel shows it). While the staff panel is open
 * a read is only shown there, never dispatched (12/06): a visit started behind the panel made the same label "do
 * nothing" once the panel closed (the reducer ignores the visit's own label).
 */
export function gateScan(
  key: string,
  c: ScanContext & { staffOpen: boolean; declined: Declined | null },
): { drop: DropReason | null; declined: Declined | null } {
  const d = declinedScan(key, { declined: c.declined, visitKey: c.lastKey, now: c.now })
  if (d.drop) return { drop: 'declined', declined: d.declined }
  if (c.staffOpen) return { drop: 'staff', declined: d.declined }
  if (ignoreScan(key, c)) return { drop: 'cooldown', declined: d.declined }
  return { drop: null, declined: d.declined }
}
