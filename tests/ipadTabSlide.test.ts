import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dragOffset, EDGE_GIVE, neighbour, slideDir, slideMs, SLIDE_MS, swipeCommits, swipeDir, TAB_ORDER } from '../src/ipad/screens/tabs/tabSlide.ts'

test('the tabs in the nav order; the tab beside each, none past the ends', () => {
  assert.deepEqual(TAB_ORDER, ['today', 'recipes', 'reading', 'mycurl'])
  assert.equal(neighbour('today', 1), 'recipes')
  assert.equal(neighbour('today', -1), null)
  assert.equal(neighbour('reading', -1), 'recipes')
  assert.equal(neighbour('mycurl', 1), null)
})

test('a slide comes in from the side its tab is on; a finger to the left shows the next tab', () => {
  assert.equal(slideDir('today', 'reading'), 1)
  assert.equal(slideDir('mycurl', 'recipes'), -1)
  assert.equal(swipeDir(-40), 1)
  assert.equal(swipeDir(40), -1)
})

test('the pages follow the finger 1:1, and give a fifth of it past the ends', () => {
  assert.equal(dragOffset(-200, true), -200)
  assert.equal(dragOffset(300, false), 300 * EDGE_GIVE)
})

test('let go past a quarter of the width, or flicked its way, a swipe goes on; otherwise it springs back', () => {
  const W = 1024
  assert.equal(swipeCommits(-256, W, 0, true), true) // a quarter, held still
  assert.equal(swipeCommits(-200, W, 0, true), false) // a fifth, held still
  assert.equal(swipeCommits(-120, W, -0.6, true), true) // a short flick its way
  assert.equal(swipeCommits(-120, W, 0.6, true), false) // flicked back the other way
  assert.equal(swipeCommits(-12, W, -2, true), false) // a twitch, however quick
  assert.equal(swipeCommits(-600, W, -2, false), false) // nothing beside
})

test("a slide's rest takes what is left of its time, never under 160 ms", () => {
  assert.equal(slideMs(0), SLIDE_MS)
  assert.equal(slideMs(-0.5), SLIDE_MS / 2)
  assert.equal(slideMs(0.95), 160)
})
