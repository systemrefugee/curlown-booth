import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, reducer, type Action, type AppState } from '../src/app/store.ts'

function run(state: AppState, ...actions: Action[]): AppState {
  return actions.reduce(reducer, state)
}

const withResult = run(initialState, { type: 'PRESET', id: 'homeAfter' })

test('OPEN_RECIPE switches to the recipes tab and opens the detail; CLOSE_RECIPE returns to the list', () => {
  const opened = run(withResult, { type: 'OPEN_RECIPE', id: 'washday' })
  assert.equal(opened.tab, 'recipes')
  assert.deepEqual(opened.recipe, { id: 'washday', cooking: null })
  assert.equal(run(opened, { type: 'CLOSE_RECIPE' }).recipe, null)
})

test('SET_RECIPE_FILTER changes the list filter', () => {
  assert.equal(run(withResult, { type: 'SET_RECIPE_FILTER', filter: 'seasonal' }).recipeFilter, 'seasonal')
})

test('TOGGLE_STEP checks and unchecks a step, per recipe', () => {
  let s = run(
    withResult,
    { type: 'TOGGLE_STEP', id: 'washday', index: 2 },
    { type: 'TOGGLE_STEP', id: 'refresh', index: 0 },
  )
  assert.deepEqual(s.doneSteps, { washday: [2], refresh: [0] })
  s = run(s, { type: 'TOGGLE_STEP', id: 'washday', index: 2 })
  assert.deepEqual(s.doneSteps.washday, [])
})

test('cooking mode walks steps, clamps at both ends, and ends on a completion page', () => {
  const steps = 6 // 기본 워시데이
  let s = run(withResult, { type: 'OPEN_RECIPE', id: 'washday' }, { type: 'START_COOKING' })
  assert.equal(s.recipe?.cooking, 0)
  s = run(s, { type: 'COOK_BACK' })
  assert.equal(s.recipe?.cooking, 0)
  for (let i = 0; i < steps + 3; i++) s = run(s, { type: 'COOK_NEXT' })
  assert.equal(s.recipe?.cooking, steps)
  s = run(s, { type: 'EXIT_COOKING' })
  assert.deepEqual(s.recipe, { id: 'washday', cooking: null })
})

test('cooking actions do nothing without an open recipe', () => {
  assert.equal(run(withResult, { type: 'START_COOKING' }), withResult)
  assert.equal(run(withResult, { type: 'COOK_NEXT' }), withResult)
})

test('step navigation does nothing while the detail is open but 요리 모드 is not', () => {
  const detail = run(withResult, { type: 'OPEN_RECIPE', id: 'washday' })
  assert.equal(run(detail, { type: 'COOK_NEXT' }), detail)
  assert.equal(run(detail, { type: 'COOK_BACK' }), detail)
})

test('SHOW_PRODUCTS opens 내 재료함 over 레시피 on the ingredient’s category; the recipe stays open for the way back', () => {
  const s = run(withResult, { type: 'OPEN_RECIPE', id: 'washday' }, { type: 'SHOW_PRODUCTS', productType: 'gel' })
  assert.equal(s.tab, 'recipes')
  assert.equal(s.productsOpen, true)
  assert.equal(s.productCategory, 'styler')
  assert.equal(s.productFilters.texture, '젤')
  assert.equal(s.recipe?.id, 'washday')
})

test('내 재료함 closes back to its tab, and switching tabs closes it too', () => {
  const open = run(withResult, { type: 'SELECT_TAB', tab: 'my' }, { type: 'OPEN_PRODUCTS' })
  assert.equal(open.productsOpen, true)
  const closed = run(open, { type: 'CLOSE_PRODUCTS' })
  assert.equal(closed.productsOpen, false)
  assert.equal(closed.tab, 'my')
  assert.equal(run(open, { type: 'SELECT_TAB', tab: 'home' }).productsOpen, false)
})

test('presets clear the open recipe, filters, checked steps, and product type', () => {
  const busy = run(
    withResult,
    { type: 'OPEN_RECIPE', id: 'washday' },
    { type: 'TOGGLE_STEP', id: 'washday', index: 0 },
    { type: 'SET_RECIPE_FILTER', filter: 'refresh' },
    { type: 'SHOW_PRODUCTS', productType: 'gel' },
  )
  const s = run(busy, { type: 'PRESET', id: 'homeAfter' })
  assert.equal(s.recipe, null)
  assert.equal(s.recipeFilter, 'all')
  assert.deepEqual(s.doneSteps, {})
  assert.equal(s.productFilters.texture, null)
})

test('VIEW_RECIPES from a result lands on the list, not an old detail', () => {
  const s = run(withResult, { type: 'OPEN_RECIPE', id: 'deep' }, { type: 'PRESET', id: 'result:basic' })
  const opened = run(s, { type: 'OPEN_RECIPE', id: 'deep' })
  const result: AppState = { ...opened, diagnosis: { ...s.diagnosis!, step: { kind: 'result' } } }
  const viewed = run(result, { type: 'VIEW_RECIPES' })
  assert.equal(viewed.tab, 'recipes')
  assert.equal(viewed.recipe, null)
})
