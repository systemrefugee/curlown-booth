// The illustration palette, after Pattern_261101: chocolate hair, pink skin with
// clay shading, cream highlights, and one sky accent. Flat colors only, so
// drawings support the brand UI instead of competing with it. A drawing may sit
// on one flat field from FIELDS.
import type { Token } from './palette.ts'

export const ILLUSTRATION = {
  /** Hair, dark shapes, line work. */
  ink: '#502C1D',
  /** The result character's skin. */
  skin: '#D2B4BA',
  /** Ear, neck shadow, lips: the face's only shading. */
  shade: '#CC9085',
  /** Cream: the designer's drawings' light shapes and highlights. */
  paper: '#EDEBE8',
  /** The single accent: clips, ribbons, stickers, small props. */
  accent: '#A9C8DB',
} as const

/** The brand colors an illustration's background field may use. */
export const FIELDS: Token[] = ['chocolate', 'cream', 'oat']
