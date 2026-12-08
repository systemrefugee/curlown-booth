import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULTS, SETTINGS_KEY, loadSettings, resetSettings, saveSettings } from '../src/ipad/settings.ts'

const store = (v: string | null) => ({ getItem: (k: string) => (k === SETTINGS_KEY ? v : null) })

test('missing or broken storage gives the defaults', () => {
  assert.deepEqual(DEFAULTS, { zoom: 4, roi: 1, flip: false, idleSeconds: 90, preview: false, previewMirror: true, previewTurn: false })
  assert.deepEqual(loadSettings(store(null)), DEFAULTS)
  assert.deepEqual(loadSettings(store('not json')), DEFAULTS)
  assert.deepEqual(loadSettings(store('{"zoom":"x"}')), DEFAULTS)
  assert.deepEqual(loadSettings({ getItem: () => { throw new Error('denied') } }), DEFAULTS)
})

test('values are clamped', () => {
  assert.equal(loadSettings(store('{"zoom":0}')).zoom, 1)
  assert.equal(loadSettings(store('{"zoom":99}')).zoom, 10)
  assert.equal(loadSettings(store('{"roi":0.1}')).roi, 0.4)
  assert.equal(loadSettings(store('{"roi":2}')).roi, 1)
  assert.equal(loadSettings(store('{"idleSeconds":5}')).idleSeconds, 30)
  assert.equal(loadSettings(store('{"idleSeconds":9999}')).idleSeconds, 600)
  assert.equal(loadSettings(store('{"flip":"yes"}')).flip, false)
  assert.equal(loadSettings(store('{"flip":true}')).flip, true)
  assert.equal(loadSettings(store('{"preview":1}')).preview, false)
  assert.equal(loadSettings(store('{"preview":true}')).preview, true)
  assert.equal(loadSettings(store('{"previewMirror":false}')).previewMirror, false)
  assert.equal(loadSettings(store('{"previewMirror":0}')).previewMirror, true, 'only an explicit false turns the mirror off')
  assert.equal(loadSettings(store('{"previewTurn":true}')).previewTurn, true)
  assert.equal(loadSettings(store('{"previewTurn":"yes"}')).previewTurn, false)
})

test('settings saved before 카메라 보이기 and the preview switches existed load with the defaults for them, and keep their zoom and area', () => {
  assert.deepEqual(loadSettings(store('{"zoom":5,"roi":0.8,"flip":true,"idleSeconds":90}')), { zoom: 5, roi: 0.8, flip: true, idleSeconds: 90, preview: false, previewMirror: true, previewTurn: false })
  assert.deepEqual(loadSettings(store('{"zoom":4,"roi":1,"flip":false,"idleSeconds":90,"preview":true}')), { ...DEFAULTS, preview: true })
})

test('save then load round-trips', () => {
  const m = new Map<string, string>()
  const s = { zoom: 3.5, roi: 0.6, flip: true, idleSeconds: 120, preview: true, previewMirror: false, previewTurn: true }
  saveSettings({ setItem: (k, v) => void m.set(k, v) }, s)
  assert.ok(m.has(SETTINGS_KEY))
  assert.deepEqual(loadSettings({ getItem: (k) => m.get(k) ?? null }), s)
})

test('[설정 초기화] resets zoom, area and idle time, and keeps 화면 뒤집기, 카메라 보이기 and the preview switches as they are', () => {
  const setUp = { flip: true, preview: true, previewMirror: false, previewTurn: true }
  assert.deepEqual(resetSettings({ zoom: 9, roi: 0.6, idleSeconds: 120, ...setUp }), { zoom: 4, roi: 1, idleSeconds: 90, ...setUp })
  assert.deepEqual(resetSettings({ ...DEFAULTS, zoom: 2, roi: 0.8, idleSeconds: 30 }), DEFAULTS)
})
