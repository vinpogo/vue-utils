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
  const store = createStore<{ id: string }>()
  const tabA = { id: 'a' }
  const tabB = { id: 'b' }
  store.applySnapshot(tabA, {
    url: 'http://localhost/a',
    entries: [
      entry('Foo', 'useForm'),
      entry('Bar', 'useForm'),
    ],
  })
  store.applySnapshot(tabB, {
    url: 'http://localhost/b',
    entries: [entry('Baz', 'useCart')],
  })
  return { store, tabA, tabB }
}

test('groups everything per tab', () => {
  const { store } = setup()
  expect(store.filter()).toEqual({
    tabs: [
      {
        url: 'http://localhost/a',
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
        groups: {
          useCart: {
            'Baz/useCart-1': {
              componentName: 'Baz',
              state: {},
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
  store.upsert(tabB, entry('Baz', 'useCart', { items: 2 }))
  expect(
    store.get('useCart').tabs[0]!.groups.useCart![
      'Baz/useCart-1'
    ]!.state,
  ).toEqual({ items: 2 })

  store.remove(tabB, 'Baz/useCart-1')
  expect(store.get('useCart').tabs).toEqual([])
})

test('snapshots replace a tab and dropping removes it', () => {
  const { store, tabA } = setup()
  store.applySnapshot(tabA, {
    url: 'http://localhost/a2',
    entries: [],
  })
  expect(store.filter().tabs[0]).toEqual({
    url: 'http://localhost/a2',
    groups: {},
  })

  store.dropClient(tabA)
  expect(store.filter().tabs).toHaveLength(1)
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
      '{"tabs":[{"url":"http://localhost/","groups":{"__proto__":{"__proto__":{"componentName":"Evil","state":{}}}}}]}',
    ),
  )
  expect(
    ({} as Record<string, unknown>).componentName,
  ).toBe(undefined)
})
