import { expect, test } from 'vitest'

import type { SerializedEntry } from '../protocol'
import { createStore } from './store'

const entry = (
  componentName: string,
  groupId: string,
  state: unknown = {},
): SerializedEntry => ({
  uid: `${componentName}/${groupId}-1`,
  groupId,
  componentName,
  state,
})

const setup = () => {
  const store = createStore<{ id: string }>({
    historySize: 3,
  })
  const tabA = { id: 'a' }
  const tabB = { id: 'b' }
  store.applySnapshot(tabA, {
    url: 'http://localhost/a',
    entries: [
      entry('Foo', 'useForm'),
      entry('Bar', 'useForm'),
    ],
    at: 10,
  })
  store.applySnapshot(tabB, {
    url: 'http://localhost/b',
    entries: [entry('Baz', 'useCart', { items: 0 })],
    at: 20,
  })
  return { store, tabA, tabB }
}

const cart = (
  store: ReturnType<typeof setup>['store'],
  options?: Parameters<typeof store.get>[1],
) =>
  store.get('useCart', options).tabs[0]!.groups.useCart![
    'Baz/useCart-1'
  ]!

test('groups everything per tab', () => {
  const { store } = setup()
  expect(store.filter()).toEqual({
    tabs: [
      {
        url: 'http://localhost/a',
        capturedAt: 10,
        groups: {
          useForm: {
            'Foo/useForm-1': {
              componentName: 'Foo',
              state: {},
            },
            'Bar/useForm-1': {
              componentName: 'Bar',
              state: {},
            },
          },
        },
      },
      {
        url: 'http://localhost/b',
        capturedAt: 20,
        groups: {
          useCart: {
            'Baz/useCart-1': {
              componentName: 'Baz',
              state: { items: 0 },
            },
          },
        },
      },
    ],
  })
})

test('filters by uid or group and drops empty tabs', () => {
  const { store } = setup()
  const result = store.filter('Bar')
  expect(result.tabs).toHaveLength(1)
  expect(
    Object.keys(result.tabs[0]!.groups.useForm!),
  ).toEqual(['Bar/useForm-1'])
  expect(store.filter('Cart').tabs[0]!.url).toBe(
    'http://localhost/b',
  )
})

test('gets by exact uid or group id', () => {
  const { store } = setup()
  expect(
    Object.keys(
      store.get('useForm').tabs[0]!.groups.useForm!,
    ),
  ).toHaveLength(2)
  expect(
    Object.keys(
      store.get('Foo/useForm-1').tabs[0]!.groups.useForm!,
    ),
  ).toEqual(['Foo/useForm-1'])
  expect(store.get('useFor').tabs).toEqual([])
})

test('applies upserts and removes', () => {
  const { store, tabB } = setup()
  store.upsert(
    tabB,
    entry('Baz', 'useCart', { items: 2 }),
    30,
  )
  expect(cart(store).state).toEqual({ items: 2 })

  store.remove(tabB, 'Baz/useCart-1')
  expect(store.get('useCart').tabs).toEqual([])
})

test('snapshots replace a tab and dropping removes it', () => {
  const { store, tabA } = setup()
  store.applySnapshot(tabA, {
    url: 'http://localhost/a2',
    entries: [],
    at: 30,
  })
  expect(store.filter().tabs[0]).toEqual({
    url: 'http://localhost/a2',
    capturedAt: 30,
    groups: {},
  })

  store.dropClient(tabA)
  expect(store.filter().tabs).toHaveLength(1)
  expect(store.clients()).toHaveLength(1)
})

test('records changes, skipping unchanged state', () => {
  const { store, tabB } = setup()
  store.upsert(
    tabB,
    entry('Baz', 'useCart', { items: 1 }),
    30,
  )
  // a requested snapshot repeats the same state
  store.applySnapshot(tabB, {
    url: 'http://localhost/b',
    entries: [entry('Baz', 'useCart', { items: 1 })],
    at: 40,
  })
  store.upsert(
    tabB,
    entry('Baz', 'useCart', { items: 2 }),
    50,
  )

  expect(cart(store, { history: 10 }).history).toEqual([
    { at: 20, state: { items: 0 } },
    { at: 30, state: { items: 1 } },
    { at: 50, state: { items: 2 } },
  ])
  // no history unless asked for
  expect(cart(store)).not.toHaveProperty('history')
})

test('keeps no history with `historySize: 0`', () => {
  const store = createStore<object>({ historySize: 0 })
  const tab = {}
  store.applySnapshot(tab, {
    url: 'http://localhost/',
    entries: [entry('Baz', 'useCart', { items: 0 })],
    at: 10,
  })
  store.upsert(
    tab,
    entry('Baz', 'useCart', { items: 1 }),
    20,
  )

  const result = store.get('useCart', { history: 10 })
  const cartEntry =
    result.tabs[0]!.groups.useCart!['Baz/useCart-1']!
  expect(cartEntry.state).toEqual({ items: 1 })
  expect(cartEntry.history).toEqual([])
})

test('keeps the last `historySize` changes', () => {
  const { store, tabB } = setup()
  for (let items = 1; items <= 5; items++)
    store.upsert(
      tabB,
      entry('Baz', 'useCart', { items }),
      20 + items,
    )
  expect(
    cart(store, { history: 10 }).history!.map(
      ({ state }) => state,
    ),
  ).toEqual([{ items: 3 }, { items: 4 }, { items: 5 }])
})

test('selects history by count and time', () => {
  const { store, tabB } = setup()
  store.upsert(
    tabB,
    entry('Baz', 'useCart', { items: 1 }),
    30,
  )
  store.upsert(
    tabB,
    entry('Baz', 'useCart', { items: 2 }),
    40,
  )

  expect(
    cart(store, { history: 1 }).history!.map(
      ({ at }) => at,
    ),
  ).toEqual([40])
  expect(cart(store, { history: 0 }).history).toEqual([])
  // inclusive, so a change in the same ms as the baseline isn't lost
  expect(
    cart(store, { since: 30 }).history!.map(({ at }) => at),
  ).toEqual([30, 40])
  expect(cart(store, { since: 41 }).history).toEqual([])
  expect(
    cart(store, { since: 10, history: 2 }).history!.map(
      ({ at }) => at,
    ),
  ).toEqual([30, 40])
})

test('a snapshot keeps the history of entries it still has', () => {
  const { store, tabB } = setup()
  store.upsert(
    tabB,
    entry('Baz', 'useCart', { items: 1 }),
    30,
  )
  store.applySnapshot(tabB, {
    url: 'http://localhost/b',
    entries: [
      entry('Baz', 'useCart', { items: 2 }),
      entry('Qux', 'useCart'),
    ],
    at: 40,
  })
  expect(cart(store, { history: 10 }).history).toHaveLength(
    3,
  )
})

test('marks tabs fresh only when their snapshot answered `freshFor`', () => {
  const { store, tabA, tabB } = setup()
  store.applySnapshot(tabA, {
    url: 'http://localhost/a',
    entries: [],
    at: 30,
    requestId: 'old',
  })
  store.applySnapshot(tabB, {
    url: 'http://localhost/b',
    entries: [],
    at: 30,
    requestId: 'r2',
  })
  expect(
    store
      .filter('', { freshFor: 'r2' })
      .tabs.map(({ url, fresh }) => ({ url, fresh })),
  ).toEqual([
    { url: 'http://localhost/a', fresh: false },
    { url: 'http://localhost/b', fresh: true },
  ])
  expect(store.filter().tabs[0]).not.toHaveProperty('fresh')
})

test('keeps `__proto__` ids as plain keys', () => {
  const store = createStore<object>()
  store.applySnapshot(
    {},
    {
      url: 'http://localhost/',
      entries: [
        {
          uid: '__proto__',
          groupId: '__proto__',
          componentName: 'Evil',
          state: {},
        },
      ],
      at: 1,
    },
  )
  const { groups } = store.filter().tabs[0]!
  expect(Object.keys(groups)).toEqual(['__proto__'])
  expect(Object.keys(groups['__proto__']!)).toEqual([
    '__proto__',
  ])
  expect(
    JSON.parse(JSON.stringify(store.filter())),
  ).toEqual(
    JSON.parse(
      '{"tabs":[{"url":"http://localhost/","capturedAt":1,"groups":{"__proto__":{"__proto__":{"componentName":"Evil","state":{}}}}}]}',
    ),
  )
  expect(
    ({} as Record<string, unknown>).componentName,
  ).toBe(undefined)
})
