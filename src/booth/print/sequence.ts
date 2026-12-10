// The niimbluelib print sequence, kept free of the library so it can be tested. Order mirrors NiimBlue's
// PrintPreview: stop heartbeat → printInit → printPage → waitForPageFinished → waitForFinished → printEnd
// → restart heartbeat. The first failure is the one reported; printEnd always runs.

export interface TaskLike {
  printInit(): Promise<unknown>
  printPage(image: never, quantity: number): Promise<unknown>
  waitForPageFinished(): Promise<unknown>
  waitForFinished(): Promise<unknown>
  printEnd(): Promise<unknown>
}

export interface HeartbeatLike {
  stopHeartbeat(): void
  startHeartbeat(): void
  isConnected(): boolean
}

export async function runPrintTask(task: TaskLike, client: HeartbeatLike, encoded: unknown): Promise<void> {
  client.stopHeartbeat()
  let failure: unknown = null
  try {
    await task.printInit()
    await task.printPage(encoded as never, 1)
    await task.waitForPageFinished()
    await task.waitForFinished()
  } catch (e) {
    failure = e
  }
  try {
    await task.printEnd()
  } catch (e) {
    failure ??= e
  } finally {
    if (client.isConnected()) client.startHeartbeat()
  }
  if (failure !== null) throw failure
}
