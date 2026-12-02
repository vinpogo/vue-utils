import { expect, test, vi } from 'vitest'

import { createRefresher } from './refresh'
import { createStore } from './store'

const setup = () => {
  vi.useFakeTimers()
  const store = createStore<{ id: string }>()
  const tabA = { id: 'a' }
  const tabB = { id: 'b' }
  const request = vi.fn<() => void>()
  const refresher = createRefresher({
    store,
    request,
    timeout: 1000,
  })
  const answer = (tab: { id: string }) => {
    store.applySnapshot(tab, {
      url: `http://localhost/${tab.id}`,
      entries: [],
      at: 0,
    })
    refresher.settle(tab)
  }
  answer(tabA)
  answer(tabB)
  return { store, tabA, tabB, answer, request, refresher }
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

  const freshAfter = await asked
  expect(
    store
      .filter('', { freshAfter })
      .tabs.map(({ url, fresh }) => ({ url, fresh })),
  ).toEqual([
    { url: 'http://localhost/a', fresh: true },
    { url: 'http://localhost/b', fresh: false },
  ])
  teardown()
})

test('stops waiting for a tab that disconnects', async () => {
  const { store, tabA, tabB, answer, refresher } = setup()
  const asked = refresher.refresh()
  answer(tabA)
  store.dropClient(tabB)
  refresher.settle(tabB)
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
  const freshAfter = await second
  expect(
    store
      .filter('', { freshAfter })
      .tabs.every(({ fresh }) => fresh),
  ).toBe(true)
  teardown()
})

test('resolves at once without connected tabs', async () => {
  vi.useFakeTimers()
  const request = vi.fn<() => void>()
  const refresher = createRefresher({
    store: createStore<object>(),
    request,
    timeout: 1000,
  })
  expect(await settled(refresher.refresh())).toBe(true)
  expect(request).not.toHaveBeenCalled()
  teardown()
})
