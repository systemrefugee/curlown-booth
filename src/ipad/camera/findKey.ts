import type { LabelKey } from '../../booth/result.ts'

// Spec 5.7: find [WCSQN][123][123] (an -L / -S after it is fine) anywhere a label address could put it, so today's
// placeholder URL, a later address and a code-only QR all scan: ".../r/C22-L", "...?k=C22-L", ".../C22-L.html",
// ".../labels/C22-L.png", "#S13-S", "C22".
//
// WIDE (uppercase only): the code follows the start of the text or any character that is not a letter or digit, and is
// followed by the end, by any such character other than "-", or by -L / -S (or L / S) and then the end or such a character.
// So "xW12", "AW12", "W123" and "W12-X" never match.
const WIDE = /(?<=^|[^\p{L}\p{N}])([WCSQN][123][123])(?:-?([LS])(?=$|[^\p{L}\p{N}])|(?=$|[^\p{L}\p{N}-]))/u
// PATH (any case, the rule before the widening, kept so its addresses keep scanning): the code is a whole path segment,
// at the start or after "/", and ends the text or is followed by / ? # &. Length is optional ("N11" means long); the dash
// is optional ("W31L").
const PATH = /(?:^|\/)([WCSQN][123][123])(?:-?([LS]))?(?=$|[/?#&])/i

/** A label key from any QR text: today's placeholder URL, a future address, or a bare code. The first code wins. */
export function findKey(text: string): LabelKey | null {
  const hits = [WIDE.exec(text), PATH.exec(text)].filter((m): m is RegExpExecArray => m !== null)
  if (!hits.length) return null
  const start = (m: RegExpExecArray) => m.index + m[0].indexOf(m[1])
  const m = hits.reduce((a, b) => (start(b) < start(a) ? b : a))
  return `${m[1].toUpperCase()}-${(m[2] ?? 'L').toUpperCase()}`
}
