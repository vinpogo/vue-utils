import { expect, test, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

import { connectBridge } from './bridge'
import {
  debug,
  moduleScopes,
  setUidGenerator,
} from './debug'
import {
  EVENT_REMOVE,
  EVENT_SNAPSHOT,
  EVENT_UPSERT,
  type VuebuggerHook,
} from './protocol'
import { byGroupId, byUid } from './registry'

const setup = () => {
  vi.useFakeTimers()
  setUidGenerator(() => 'id')
  let request: (() => void) | undefined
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
    request: () => request?.(),
  }
}

const teardown = (disconnect: () => void) => {
  disconnect()
  byUid.clear()
  byGroupId.clear()
  moduleScopes.clear()
  vi.useRealTimers()
}

test('sends a snapshot on connect', () => {
  const { send, disconnect } = setup()
  expect(send).toHaveBeenCalledExactlyOnceWith(
    EVENT_SNAPSHOT,
    {
      url: '',
      entries: [],
    },
  )
  teardown(disconnect)
})

test('sends debounced, serialized upserts', async () => {
  const { send, disconnect } = setup()
  send.mockClear()

  const count = ref(1)
  const scope = effectScope()
  scope.run(() => debug('useCount', { count }))
  await nextTick()
  count.value = 2
  await nextTick()
  count.value = 3
  await nextTick()

  expect(send).not.toHaveBeenCalled()
  vi.advanceTimersByTime(50)

  expect(send).toHaveBeenCalledExactlyOnceWith(
    EVENT_UPSERT,
    {
      entry: {
        uid: 'No component/useCount-id',
        groupId: 'useCount',
        componentName: 'No component',
        state: { count: 3 },
      },
    },
  )

  scope.stop()
  teardown(disconnect)
})

test('sends a remove when the scope is disposed', async () => {
  const { send, disconnect } = setup()
  const scope = effectScope()
  scope.run(() => debug('useCount', { count: ref(1) }))
  await nextTick()
  vi.advanceTimersByTime(50)
  send.mockClear()

  scope.stop()
  vi.advanceTimersByTime(50)

  expect(send).toHaveBeenCalledExactlyOnceWith(
    EVENT_REMOVE,
    {
      uid: 'No component/useCount-id',
    },
  )
  teardown(disconnect)
})

test('answers requests with a full snapshot', async () => {
  const { send, request, disconnect } = setup()
  const scope = effectScope()
  scope.run(() => debug('useCount', { count: ref(1) }))
  await nextTick()
  send.mockClear()

  request()

  expect(send).toHaveBeenCalledExactlyOnceWith(
    EVENT_SNAPSHOT,
    {
      url: '',
      entries: [
        {
          uid: 'No component/useCount-id',
          groupId: 'useCount',
          componentName: 'No component',
          state: { count: 1 },
        },
      ],
    },
  )
  // pending debounced update was superseded by the snapshot
  vi.advanceTimersByTime(50)
  expect(send).toHaveBeenCalledOnce()

  scope.stop()
  teardown(disconnect)
})

test('clears the server copy on disconnect', async () => {
  const { send, disconnect } = setup()
  const scope = effectScope()
  scope.run(() => debug('useCount', { count: ref(1) }))
  await nextTick()
  send.mockClear()

  disconnect()
  vi.advanceTimersByTime(50)

  // pending upserts are cancelled, only the empty snapshot goes out
  expect(send).toHaveBeenCalledExactlyOnceWith(
    EVENT_SNAPSHOT,
    { url: '', entries: [] },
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
