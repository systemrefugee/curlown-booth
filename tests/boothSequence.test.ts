import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runPrintTask, type HeartbeatLike, type TaskLike } from '../src/booth/print/sequence.ts'

function fakes(fail: Partial<Record<keyof TaskLike, Error>> = {}, connected = true) {
  const steps: string[] = []
  const step = (name: keyof TaskLike) => async () => { steps.push(name); if (fail[name]) throw fail[name] }
  const task: TaskLike = {
    printInit: step('printInit'), printPage: step('printPage'), waitForPageFinished: step('waitForPageFinished'),
    waitForFinished: step('waitForFinished'), printEnd: step('printEnd'),
  }
  const hb: HeartbeatLike = {
    stopHeartbeat: () => steps.push('stopHeartbeat'), startHeartbeat: () => steps.push('startHeartbeat'), isConnected: () => connected,
  }
  return { task, hb, steps }
}

test('runs the library sequence and restarts the heartbeat', async () => {
  const { task, hb, steps } = fakes()
  await runPrintTask(task, hb, 'img')
  assert.deepEqual(steps, ['stopHeartbeat', 'printInit', 'printPage', 'waitForPageFinished', 'waitForFinished', 'printEnd', 'startHeartbeat'])
})

test('keeps the first error when printEnd also fails, and still restarts the heartbeat', async () => {
  const { task, hb, steps } = fakes({ waitForFinished: new Error('label not detected'), printEnd: new Error('end failed') })
  await assert.rejects(runPrintTask(task, hb, 'img'), /label not detected/)
  assert.equal(steps.at(-1), 'startHeartbeat')
})

test('a printEnd failure alone is reported', async () => {
  const { task, hb } = fakes({ printEnd: new Error('end failed') })
  await assert.rejects(runPrintTask(task, hb, 'img'), /end failed/)
})

test('no heartbeat restart once the printer is gone', async () => {
  const { task, hb, steps } = fakes({ printPage: new Error('port closed') }, false)
  await assert.rejects(runPrintTask(task, hb, 'img'), /port closed/)
  assert.ok(!steps.includes('startHeartbeat'))
})
