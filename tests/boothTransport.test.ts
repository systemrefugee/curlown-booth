// The booth printer connects over USB (Web Serial) or Bluetooth (Web Bluetooth). Staff pick one; the booth remembers it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSwitchableClient, type Transport, type TransportClient } from '../src/booth/print/transport.ts'
import { PRINT } from '../src/booth/print/settings.ts'

function fake(name: Transport, log: string[]): TransportClient {
  let connected = false
  return {
    isConnected: () => connected,
    connect: async () => { log.push(`${name}:connect`); connected = true },
    disconnect: async () => { log.push(`${name}:disconnect`); connected = false },
    print: async (_e, _o, onProgress) => { log.push(`${name}:print`); onProgress?.({ stage: 'paper', fraction: 1 }) },
    abort: async () => { log.push(`${name}:abort`); connected = false },
    reconnect: async () => { log.push(`${name}:reconnect`); return connected },
    rollLabelType: () => (name === 'usb' ? 1 : undefined),
  }
}

function setup(initial: Transport = 'usb', available: (t: Transport) => boolean = () => true) {
  const log: string[] = []
  const remembered: Transport[] = []
  const made: Transport[] = []
  const client = createSwitchableClient(
    { usb: () => { made.push('usb'); return fake('usb', log) }, bluetooth: () => { made.push('bluetooth'); return fake('bluetooth', log) } },
    initial,
    { available, remember: (t) => remembered.push(t) },
  )
  return { client, log, remembered, made }
}

test('connects and prints through the chosen transport only', async () => {
  const { client, log, made } = setup('bluetooth')
  assert.equal(client.transport(), 'bluetooth')
  await client.connect()
  const progress: unknown[] = []
  await client.print(new Uint8Array(), PRINT, (p) => progress.push(p))
  assert.deepEqual(log, ['bluetooth:connect', 'bluetooth:print'])
  assert.deepEqual(progress, [{ stage: 'paper', fraction: 1 }])
  assert.deepEqual(made, ['bluetooth'], 'the other transport is never created')
  assert.equal(client.isConnected(), true)
})

test('switching disconnects the old transport and remembers the choice', async () => {
  const { client, log, remembered } = setup('usb')
  await client.connect()
  await client.setTransport('bluetooth')
  assert.deepEqual(log, ['usb:connect', 'usb:disconnect'])
  assert.deepEqual(remembered, ['bluetooth'])
  assert.equal(client.transport(), 'bluetooth')
  assert.equal(client.isConnected(), false, 'not connected until staff connect again')
})

test('choosing the current transport again keeps the connection', async () => {
  const { client, log, remembered } = setup('usb')
  await client.connect()
  await client.setTransport('usb')
  assert.deepEqual(log, ['usb:connect'])
  assert.deepEqual(remembered, [])
  assert.equal(client.isConnected(), true)
})

test('abort and reconnect go to the current transport', async () => {
  const { client, log } = setup('usb')
  await client.setTransport('bluetooth')
  await client.reconnect?.()
  await client.abort?.()
  assert.deepEqual(log, ['bluetooth:reconnect', 'bluetooth:abort'])
})

test("the roll's label type comes from the current transport", async () => {
  const { client } = setup('usb')
  assert.equal(client.rollLabelType(), 1)
  await client.setTransport('bluetooth')
  assert.equal(client.rollLabelType(), undefined)
})

test('a browser without the transport gets a clear message instead of a crash', async () => {
  const { client, made } = setup('bluetooth', (t) => t === 'usb')
  assert.equal(client.available('bluetooth'), false)
  assert.equal(client.isConnected(), false)
  await assert.rejects(client.connect(), /이 브라우저는 블루투스 연결을 지원하지 않아요/)
  assert.equal(await client.reconnect?.(), false)
  assert.equal(client.rollLabelType(), undefined)
  assert.deepEqual(made, [], 'nothing is created for an unsupported transport')
})
