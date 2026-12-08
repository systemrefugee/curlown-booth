// Pure logic of the steps pager's gestures: swipe down to close (owner, 12/05 round 7), swipe sideways or tap a side
// third to turn the page (owner, 12/06 round 10).

/** A finger has to move this far before it is a drag (and the tap under it is not a tap): the keypad's sliders. */
export const DRAG_START = 8
/** The pager: once the finger has moved this far, the gesture locks to the axis it moved most along. */
export const AXIS_LOCK = 10
/** A sideways swipe turns the page once it has gone this far… */
export const TURN_DISTANCE = 60
/** …or flicked this fast (px per ms), past a short way. */
export const TURN_SPEED = 0.5
/** Let go past this share of the sheet's height and it closes… */
export const CLOSE_SHARE = 0.25
/** …or flicked down this fast (px per ms). */
export const CLOSE_SPEED = 0.8

/**
 * The axis a pager gesture locks to: none until the finger has moved AXIS_LOCK px, then the one it moved most along (a
 * tie is sideways). 'y' only drags the sheet when it goes down; up is nothing, but no tap either.
 */
export function lockAxis(dx: number, dy: number): 'x' | 'y' | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_LOCK) return null
  return Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'
}

/**
 * A sideways swipe, in the visitor's direction (the flipped display already undone): +1 (next) for a swipe to the left,
 * -1 (previous) to the right, 0 when it went too short and too slow. `speed` is px per ms, left negative.
 */
export function swipeTurn(dx: number, speed: number): -1 | 0 | 1 {
  const far = Math.abs(dx) >= TURN_DISTANCE || (Math.abs(dx) >= AXIS_LOCK * 2 && Math.abs(speed) >= TURN_SPEED && Math.sign(speed) === Math.sign(dx))
  if (!far) return 0
  return dx < 0 ? 1 : -1
}

/** A tap on the pager's empty space, at `share` of its width from the visitor's left: the left third goes back, the right third on. */
export function thirdTurn(share: number): -1 | 0 | 1 {
  if (share < 1 / 3) return -1
  if (share > 2 / 3) return 1
  return 0
}

/** Where the page sits while swiped: with the finger, but held back to a fifth where there is no page to turn to. */
export const pageOffset = (dx: number, canTurn: boolean) => (canTurn ? dx * 0.6 : dx * 0.2)

/** Where the sheet sits while dragged: with the finger, never above its place. */
export const sheetOffset = (dy: number) => Math.max(0, dy)

/** On letting go: close past a quarter of the height or on a quick flick down, otherwise spring back. */
export function releaseCloses(dy: number, height: number, speed: number): boolean {
  return dy > 0 && (dy >= height * CLOSE_SHARE || speed >= CLOSE_SPEED)
}

/**
 * The finger's speed at release along one axis (`y` is the position on it), px per ms, down (or right) positive: over its
 * last ~100 ms of moves, so a finger that stopped before letting go isn't a flick.
 */
export function releaseSpeed(moves: { t: number; y: number }[], now: number): number {
  const recent = moves.filter((m) => now - m.t <= 100)
  if (recent.length < 2) return 0
  const a = recent[0]
  const b = recent[recent.length - 1]
  return b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0
}
