// Refuse to render labels in a fallback font. document.fonts.check() returns true for unknown families,
// so each family is measured against a plain fallback: if the widths match, the font is not there.
import type { Page } from 'playwright'

export async function assertFontsInstalled(page: Page, families: string[]): Promise<void> {
  const missing = await page.evaluate((families) => {
    const probe = 'CURLOWN W13 가는 모발에 숱이 많은 웨이브 0123456789'
    const ctx = document.createElement('canvas').getContext('2d')!
    const width = (font: string) => { ctx.font = font; return ctx.measureText(probe).width }
    return families.filter((f) => ['monospace', 'serif'].every((fb) => width(`40px ${f}, ${fb}`) === width(`40px ${fb}`)))
  }, families)
  if (missing.length) throw new Error(`font not installed: ${missing.join(', ')} (labels would render in a fallback font)`)
}
