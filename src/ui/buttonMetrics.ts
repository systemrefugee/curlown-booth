// Blob button proportions from Pattern_261101 (52.52pt buttons, 19.1pt labels):
// the label is 36% of the height, and sits at least 44% of the height in from
// each pointed end. The shape itself is BlobShape in pattern.tsx.

export interface ButtonMetrics {
  height: number
  padX: number
  fontSize: number
}

export function buttonMetrics(height: number): ButtonMetrics {
  return {
    height,
    padX: Math.round(height * 0.44),
    fontSize: Math.round(height * 0.36),
  }
}

export const BUTTON_HEIGHT = { xl: 64, lg: 52, md: 40 } as const
