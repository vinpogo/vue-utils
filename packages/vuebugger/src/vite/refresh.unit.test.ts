import { expect, test, vi } from 'vitest'

import { createRefresher } from './refresh'
import { createStore } from './store'

type Tab = { id: string }

const setup = () => {
  vi.useFakeTimers()
  const store = createStore<Tab>()
  const tabA = { id: 'a' }
  const tabB = { id: 'b' }
  const request = vi.fn<(id: string) => void>()
  const refresher = createRefresher({
    store,
    request,
    timeout: 1000,
  })
  const snapshot = (tab: Tab, requestId?: string) => {
    store.applySnapshot(tab, {
      url: `http://localhost/${tab.id}`,
      entries: [],
      at: 0,
      requestId,
    })
    refresher.settle(tab, requestId)
  }
  /** Answers the latest request. */
  const answer = (tab: Tab) =>
    snapshot(tab, request.mock.lastCall?.[0])
  snapshot(tabA)
  snapshot(tabB)
  return {
    store,
    tabA,
    tabB,
    snapshot,
    answer,
    request,
    refresher,
  }
}

const teardown = () => {
  vi.useRealTimers()
}

const settled = async (promise: Promise<unknown>) => {
  let done = false
  void promise.then(() => {
    done = true
  })
  await Promise.resolve()
  return done
}

const freshness = (
  store: ReturnType<typeof setup>['store'],
  freshFor: string,
) =>
  store
    .filter('', { freshFor })
    .tabs.map(({ url, fresh }) => ({ url, fresh }))

test('resolves once every tab has answered, without waiting', async () => {
  const { tabA, tabB, answer, request, refresher } = setup()
  const asked = refresher.refresh()
  expect(request).toHaveBeenCalledOnce()

  answer(tabA)
  expect(await settled(asked)).toBe(false)
  answer(tabB)
  expect(await settled(asked)).toBe(true)
  teardown()
})

test('gives up on a tab that does not answer, and marks it', async () => {
  const { store, tabA, answer, refresher } = setup()
  const asked = refresher.refresh()
  answer(tabA)

  vi.advanceTimersByTime(999)
  expect(await settled(asked)).toBe(false)
  vi.advanceTimersByTime(1)

  expect(freshness(store, await asked)).toEqual([
    { url: 'http://localhost/a', fresh: true },
    { url: 'http://localhost/b', fresh: false },
  ])
  teardown()
})

test('ignores snapshots that answer an earlier request', async () => {
  const {
    store,
    tabA,
    tabB,
    snapshot,
    answer,
    request,
    refresher,
  } = setup()
  const first = refresher.refresh()
  answer(tabA)
  vi.advanceTimersByTime(1000)
  await first
  const earlier = request.mock.lastCall![0]

  const second = refresher.refresh()
  answer(tabA)
  // tabB's late reply to the first request arrives during the second
  snapshot(tabB, earlier)
  expect(await settled(second)).toBe(false)
  expect(
    freshness(store, request.mock.lastCall![0]),
  ).toEqual([
    { url: 'http://localhost/a', fresh: true },
    { url: 'http://localhost/b', fresh: false },
  ])

  answer(tabB)
  expect(await settled(second)).toBe(true)
  teardown()
})

test('ignores snapshots a tab sends on its own', async () => {
  const { tabA, tabB, snapshot, answer, refresher } =
    setup()
  const asked = refresher.refresh()
  answer(tabA)
  snapshot(tabB)
  expect(await settled(asked)).toBe(false)
  teardown()
})

test('stops waiting for a tab that disconnects', async () => {
  const { store, tabA, tabB, answer, refresher } = setup()
  const asked = refresher.refresh()
  answer(tabA)
  store.dropClient(tabB)
  refresher.forget(tabB)
  expect(await settled(asked)).toBe(true)
  teardown()
})

test('shares a running refresh no tab has answered yet', async () => {
  const { tabA, tabB, answer, request, refresher } = setup()
  const first = refresher.refresh()
  const second = refresher.refresh()
  expect(second).toBe(first)
  expect(request).toHaveBeenCalledOnce()

  answer(tabA)
  answer(tabB)
  await first
  void refresher.refresh()
  expect(request).toHaveBeenCalledTimes(2)
  teardown()
})

test('asks again for requests made after a tab answered', async () => {
  const { store, tabA, tabB, answer, request, refresher } =
    setup()
  const first = refresher.refresh()
  answer(tabA)

  // tabA's answer may predate these, so they wait for a follow-up round
  const second = refresher.refresh()
  const third = refresher.refresh()
  expect(third).toBe(second)
  expect(request).toHaveBeenCalledOnce()

  answer(tabB)
  await first
  await Promise.resolve()
  expect(request).toHaveBeenCalledTimes(2)
  expect(await settled(second)).toBe(false)

  answer(tabA)
  answer(tabB)
  expect(
    freshness(store, await second).every(
      ({ fresh }) => fresh,
    ),
  ).toBe(true)
  teardown()
})

test('resolves at once without connected tabs', async () => {
  vi.useFakeTimers()
  const request = vi.fn<(id: string) => void>()
  const refresher = createRefresher({
    store: createStore<object>(),
    request,
    timeout: 1000,
  })
  expect(await settled(refresher.refresh())).toBe(true)
  expect(request).not.toHaveBeenCalled()
  teardown()
})
