// The 띠용's shape (owner, 12/06 round 13, a mood circle; round 15, 오늘's [레시피 시작 ›] too): where it starts and how
// far it grows. Pure, for the node tests; the layer itself is Tabs.tsx's BoingLayer.

/** The shape where it starts, in the tabs' own px: its box and its corners' radius (half its width: a circle). */
export interface BoingBox {
  x: number
  y: number
  w: number
  h: number
  r: number
}

/**
 * The shape as a clip-path, scaled by `s` about its centre: a circle stays a circle(); a box with rounded corners is an
 * inset() rectangle, its corners scaling with it (the squircle's corners drawn as round ones). Either is crisp at any size.
 */
export function boingShape(b: BoingBox, width: number, height: number, s: number): string {
  const cx = b.x + b.w / 2
  const cy = b.y + b.h / 2
  if (b.w === b.h && b.r >= b.w / 2) return `circle(${(b.w / 2) * s}px at ${cx}px ${cy}px)`
  const hw = (b.w / 2) * s
  const hh = (b.h / 2) * s
  return `inset(${cy - hh}px ${width - cx - hw}px ${height - cy - hh}px ${cx - hw}px round ${b.r * s}px)`
}

/** Whether the shape scaled by `s` covers the point (x, y), `margin` px in from its edge. */
export function boingCovers(b: BoingBox, s: number, x: number, y: number, margin = 0): boolean {
  // inside the rounded rectangle: no more than r·s from its inner rectangle
  const qx = Math.max(0, Math.abs(x - (b.x + b.w / 2)) - (b.w / 2 - b.r) * s)
  const qy = Math.max(0, Math.abs(y - (b.y + b.h / 2)) - (b.h / 2 - b.r) * s)
  return Math.hypot(qx, qy) + margin <= b.r * s
}

/** How far the shape has to grow (a scale) to cover a width × height screen to its farthest corner, and 2 px more. */
export function boingCover(b: BoingBox, width: number, height: number): number {
  const corners = [
    [0, 0],
    [width, 0],
    [0, height],
    [width, height],
  ]
  const covers = (s: number) => corners.every(([x, y]) => boingCovers(b, s, x, y, 2))
  let lo = 1
  let hi = 2
  while (!covers(hi)) hi *= 2
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2
    if (covers(mid)) hi = mid
    else lo = mid
  }
  return hi
}
