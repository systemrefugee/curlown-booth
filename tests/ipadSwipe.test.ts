import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AXIS_LOCK,
  CLOSE_SHARE,
  CLOSE_SPEED,
  DRAG_START,
  lockAxis,
  pageOffset,
  releaseCloses,
  releaseSpeed,
  sheetOffset,
  swipeTurn,
  thirdTurn,
  TURN_DISTANCE,
} from '../src/ipad/screens/swipe.ts'

test("the pager's gestures lock to the axis the finger moved most along, after 10 px (round 10)", () => {
  assert.equal(DRAG_START, 8) // the keypad's sliders
  assert.equal(AXIS_LOCK, 10)
  assert.equal(lockAxis(0, 9), null)
  assert.equal(lockAxis(6, -7), null)
  assert.equal(lockAxis(0, 10), 'y')
  assert.equal(lockAxis(3, -12), 'y') // up locks too (it does nothing, but it is no tap)
  assert.equal(lockAxis(-10, 2), 'x')
  assert.equal(lockAxis(11, 11), 'x') // a tie is sideways
  assert.equal(lockAxis(12, 13), 'y')
})

test('a sideways swipe turns the page: left is next, right is previous, far or fast enough', () => {
  assert.equal(TURN_DISTANCE, 60)
  assert.equal(swipeTurn(-60, 0), 1)
  assert.equal(swipeTurn(60, 0), -1)
  assert.equal(swipeTurn(-59, 0.1), 0) // short and slow: springs back
  assert.equal(swipeTurn(-25, -0.6), 1) // a flick
  assert.equal(swipeTurn(25, 0.6), -1)
  assert.equal(swipeTurn(-15, -2), 0) // too short even for a flick
  assert.equal(swipeTurn(-30, 0.8), 0) // flicked back the other way
})

test('a tap on empty space turns the page from the side thirds only', () => {
  assert.equal(thirdTurn(0.1), -1)
  assert.equal(thirdTurn(0.33), -1)
  assert.equal(thirdTurn(0.34), 0)
  assert.equal(thirdTurn(0.5), 0)
  assert.equal(thirdTurn(0.66), 0)
  assert.equal(thirdTurn(0.67), 1)
  assert.equal(thirdTurn(0.95), 1)
})

test('the page follows a sideways finger, held back where there is no page to turn to', () => {
  assert.equal(pageOffset(-100, true), -60)
  assert.equal(pageOffset(100, false), 20)
})

test('the sheet follows the finger down, never above its place', () => {
  assert.equal(sheetOffset(120), 120)
  assert.equal(sheetOffset(-40), 0)
})

test('let go past a quarter of the height or on a flick and it closes, else it springs back', () => {
  assert.equal(CLOSE_SHARE, 0.25)
  assert.equal(CLOSE_SPEED, 0.8)
  const h = 1256
  assert.equal(releaseCloses(h * 0.25, h, 0), true)
  assert.equal(releaseCloses(h * 0.25 - 1, h, 0.1), false)
  assert.equal(releaseCloses(80, h, 1.2), true) // a quick flick
  assert.equal(releaseCloses(0, h, 2), false)
})

test('the release speed is the last 100 ms of moves', () => {
  assert.equal(releaseSpeed([{ t: 0, y: 0 }], 10), 0)
  assert.equal(releaseSpeed([{ t: 0, y: 0 }, { t: 50, y: 60 }, { t: 100, y: 120 }], 100), 1.2)
  // a finger that stopped before letting go is no flick
  assert.equal(releaseSpeed([{ t: 0, y: 0 }, { t: 50, y: 300 }], 400), 0)
})
