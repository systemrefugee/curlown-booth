import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runPrintTask, type HeartbeatLike, type TaskLike } from '../src/booth/print/sequence.ts'

function fakes(fail: Partial<Record<keyof TaskLike | 'calibrate', Error>> = {}, connected = true) {
  const steps: string[] = []
  const calibrate = async () => { steps.push('calibrate'); if (fail.calibrate) throw fail.calibrate }
  const step = (name: keyof TaskLike) => async () => { steps.push(name); if (fail[name]) throw fail[name] }
  const task: TaskLike = {
    printInit: step('printInit'), printPage: step('printPage'), waitForPageFinished: step('waitForPageFinished'),
    waitForFinished: step('waitForFinished'), printEnd: step('printEnd'),
  }
  const hb: HeartbeatLike = {
    stopHeartbeat: () => steps.push('stopHeartbeat'), startHeartbeat: () => steps.push('startHeartbeat'), isConnected: () => connected,
  }
  return { task, hb, steps, calibrate }
}

test('runs the library sequence and restarts the heartbeat', async () => {
  const { task, hb, steps, calibrate } = fakes()
  await runPrintTask(task, hb, 'img', calibrate, () => {})
  assert.deepEqual(steps, ['stopHeartbeat', 'calibrate', 'printInit', 'printPage', 'waitForPageFinished', 'waitForFinished', 'printEnd', 'startHeartbeat'])
})

test('a failed calibration is reported and still prints', async () => {
  const { task, hb, steps, calibrate } = fakes({ calibrate: new Error('calibration timed out') })
  const failures: unknown[] = []
  await runPrintTask(task, hb, 'img', calibrate, (e) => failures.push(e))
  assert.deepEqual(failures.map((e) => (e as Error).message), ['calibration timed out'])
  assert.ok(steps.includes('printPage'))
})

test('keeps the first error when printEnd also fails, and still restarts the heartbeat', async () => {
  const { task, hb, steps, calibrate } = fakes({ waitForFinished: new Error('label not detected'), printEnd: new Error('end failed') })
  await assert.rejects(runPrintTask(task, hb, 'img', calibrate, () => {}), /label not detected/)
  assert.equal(steps.at(-1), 'startHeartbeat')
})

test('a printEnd failure alone is reported', async () => {
  const { task, hb, calibrate } = fakes({ printEnd: new Error('end failed') })
  await assert.rejects(runPrintTask(task, hb, 'img', calibrate, () => {}), /end failed/)
})

test('no heartbeat restart once the printer is gone', async () => {
  const { task, hb, steps, calibrate } = fakes({ printPage: new Error('port closed') }, false)
  await assert.rejects(runPrintTask(task, hb, 'img', calibrate, () => {}), /port closed/)
  assert.ok(!steps.includes('startHeartbeat'))
})
