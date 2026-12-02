import { expect, test, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

import { connectBridge } from './bridge'
import {
  debug,
  moduleScopes,
  setUidGenerator,
} from './debug'
import {
  EVENT_DETACH,
  EVENT_REMOVE,
  EVENT_SNAPSHOT,
  EVENT_UPSERT,
  type VuebuggerHook,
} from './protocol'
import { byGroupId, byUid } from './registry'

const START = 1_000

const setup = () => {
  vi.useFakeTimers({ now: START })
  setUidGenerator(() => 'id')
  let request:
    | Parameters<VuebuggerHook['onRequest']>[0]
    | undefined
  const offRequest = vi.fn<() => void>()
  const send = vi.fn<VuebuggerHook['send']>()
  const hook: VuebuggerHook = {
    send,
    onRequest: (cb) => {
      request = cb
      return offRequest
    },
  }
  const disconnect = connectBridge(hook, { delay: 50 })
  return {
    send,
    offRequest,
    disconnect,
    request: (id = '1') => request?.({ id }),
  }
}

const teardown = (disconnect: () => void) => {
  disconnect()
  byUid.clear()
  byGroupId.clear()
  moduleScopes.clear()
  vi.useRealTimers()
}

const upsert = (count: number, at: number) => [
  EVENT_UPSERT,
  {
    entry: {
      uid: 'No component/useCount-id',
      groupId: 'useCount',
      componentName: 'No component',
      state: { count },
    },
    at,
  },
]

test('sends a snapshot on connect', () => {
  const { send, disconnect } = setup()
  expect(send).toHaveBeenCalledExactlyOnceWith(
    EVENT_SNAPSHOT,
    { url: '', entries: [], at: START },
  )
  teardown(disconnect)
})

test('sends the first change at once, then the latest per interval', async () => {
  const { send, disconnect } = setup()
  send.mockClear()

  const count = ref(1)
  const scope = effectScope()
  scope.run(() => debug('useCount', { count }))
  expect(send.mock.calls).toEqual([upsert(1, START)])

  count.value = 2
  await nextTick()
  count.value = 3
  await nextTick()
  expect(send).toHaveBeenCalledOnce()

  vi.advanceTimersByTime(50)
  expect(send.mock.calls.at(-1)).toEqual(
    upsert(3, START + 50),
  )
  expect(send).toHaveBeenCalledTimes(2)

  // nothing changed in the next interval
  vi.advanceTimersByTime(50)
  expect(send).toHaveBeenCalledTimes(2)

  scope.stop()
  teardown(disconnect)
})

test('keeps sending while a value keeps changing', async () => {
  const { send, disconnect } = setup()
  const count = ref(0)
  const scope = effectScope()
  scope.run(() => debug('useCount', { count }))
  send.mockClear()

  // a change every 20ms for 200ms never pauses long enough for a debounce
  for (let i = 1; i <= 10; i++) {
    vi.advanceTimersByTime(20)
    count.value = i
    await nextTick()
  }
  expect(send.mock.calls.length).toBeGreaterThanOrEqual(3)

  vi.advanceTimersByTime(50)
  expect(send.mock.calls.at(-1)).toEqual(
    upsert(10, START + 250),
  )

  scope.stop()
  teardown(disconnect)
})

test("sends every change with history: 'every-change'", async () => {
  const { send, disconnect } = setup()
  const count = ref(1)
  const scope = effectScope()
  scope.run(() =>
    debug(
      'useCount',
      { count },
      { history: 'every-change' },
    ),
  )
  send.mockClear()

  count.value = 2
  await nextTick()
  count.value = 3
  await nextTick()

  expect(send.mock.calls).toEqual([
    upsert(2, START),
    upsert(3, START),
  ])

  scope.stop()
  teardown(disconnect)
})

test('sends a remove when the scope is disposed', async () => {
  const { send, disconnect } = setup()
  const scope = effectScope()
  scope.run(() => debug('useCount', { count: ref(1) }))
  send.mockClear()

  scope.stop()
  vi.advanceTimersByTime(50)

  expect(send).toHaveBeenCalledExactlyOnceWith(
    EVENT_REMOVE,
    { uid: 'No component/useCount-id' },
  )
  teardown(disconnect)
})

test('answers requests with a full snapshot', async () => {
  const { send, request, disconnect } = setup()
  const count = ref(1)
  const scope = effectScope()
  scope.run(() => debug('useCount', { count }))
  count.value = 2
  await nextTick()
  send.mockClear()

  request('7')

  expect(send).toHaveBeenCalledExactlyOnceWith(
    EVENT_SNAPSHOT,
    {
      url: '',
      entries: [
        {
          uid: 'No component/useCount-id',
          groupId: 'useCount',
          componentName: 'No component',
          state: { count: 2 },
        },
      ],
      at: START,
      requestId: '7',
    },
  )
  // the pending change went out with the snapshot
  vi.advanceTimersByTime(50)
  expect(send).toHaveBeenCalledOnce()

  scope.stop()
  teardown(disconnect)
})

test('clears the server copy on disconnect', async () => {
  const { send, disconnect } = setup()
  const count = ref(1)
  const scope = effectScope()
  scope.run(() => debug('useCount', { count }))
  count.value = 2
  await nextTick()
  send.mockClear()

  disconnect()
  vi.advanceTimersByTime(50)

  // pending upserts are cancelled, the server is told to forget the tab
  expect(send).toHaveBeenCalledExactlyOnceWith(
    EVENT_DETACH,
    {},
  )

  scope.stop()
  teardown(() => {})
})

test('stops listening after disconnect', async () => {
  const { send, offRequest, disconnect } = setup()
  disconnect()
  send.mockClear()

  const scope = effectScope()
  scope.run(() => debug('useCount', { count: ref(1) }))
  await nextTick()
  vi.advanceTimersByTime(50)

  expect(send).not.toHaveBeenCalled()
  expect(offRequest).toHaveBeenCalledOnce()

  scope.stop()
  teardown(() => {})
})
