// Apple-style continuous corners (Figma's "corner smoothing"): each corner is a cubic Bézier, an arc and a cubic Bézier.
// Formula from "Desperately seeking squircles" (Figma blog).

const fmt = (n: number) => {
  const r = Math.round(n * 100) / 100
  return String(Object.is(r, -0) ? 0 : r)
}

export function squirclePath(w: number, h: number, r: number, smoothing = 0.6): string {
  const limit = Math.min(w, h) / 2
  const R = Math.max(0, Math.min(r, limit))
  const s = R === 0 ? 0 : Math.max(0, Math.min(smoothing, limit / R - 1))
  const p = Math.min((1 + s) * R, limit)

  const arcMeasure = 90 * (1 - s)
  const arcLen = Math.sin(((arcMeasure / 2) * Math.PI) / 180) * R * Math.SQRT2
  const alpha = (90 - arcMeasure) / 2
  const p3p4 = R * Math.tan(((alpha / 2) * Math.PI) / 180)
  const beta = (45 * s * Math.PI) / 180
  const c = p3p4 * Math.cos(beta)
  const d = c * Math.tan(beta)
  const b = (p - arcLen - c - d) / 3
  const a = 2 * b

  // Offsets are written for the top-right corner and rotated 90° clockwise for each following corner.
  const rot = (x: number, y: number, q: number): [number, number] => {
    let X = x
    let Y = y
    for (let i = 0; i < q; i++) [X, Y] = [-Y, X]
    return [X, Y]
  }
  const t: string[] = [`M ${fmt(p)} 0`]
  let cx = p
  let cy = 0
  const edge = (q: number, len: number) => {
    const [dx, dy] = rot(len, 0, q)
    cx += dx
    cy += dy
    t.push(`L ${fmt(cx)} ${fmt(cy)}`)
  }
  const corner = (q: number) => {
    const rel = (x: number, y: number) => {
      const [dx, dy] = rot(x, y, q)
      return `${fmt(cx + dx)} ${fmt(cy + dy)}`
    }
    const adv = (x: number, y: number) => {
      const [dx, dy] = rot(x, y, q)
      cx += dx
      cy += dy
    }
    t.push(`C ${rel(a, 0)} ${rel(a + b, 0)} ${rel(a + b + c, d)}`)
    adv(a + b + c, d)
    t.push(`A ${fmt(R)} ${fmt(R)} 0 0 1 ${rel(arcLen, arcLen)}`)
    adv(arcLen, arcLen)
    t.push(`C ${rel(d, c)} ${rel(d, b + c)} ${rel(d, a + b + c)}`)
    adv(d, a + b + c)
  }

  edge(0, w - 2 * p)
  corner(0)
  edge(1, h - 2 * p)
  corner(1)
  edge(2, w - 2 * p)
  corner(2)
  edge(3, h - 2 * p)
  corner(3)
  t.push('Z')
  return t.join(' ')
}
