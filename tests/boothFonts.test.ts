// The label generator must refuse to run when a brand font is missing (document.fonts.check says true
// for any unknown family, so the check compares widths against a fallback instead).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { assertFontsInstalled } from '../scripts/labels/fonts.ts'

test('a missing font is refused and the brand fonts pass', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await assert.rejects(assertFontsInstalled(page, ["'NoSuchFontXyz123'"]), /not installed/)
    await assertFontsInstalled(page, ["'Styrene A Trial'", "'Pyeojin Gothic'"])
  } finally {
    await browser.close()
  }
})
