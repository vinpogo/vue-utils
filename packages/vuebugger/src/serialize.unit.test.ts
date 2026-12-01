import { expect, test } from 'vitest'
import { computed, reactive, ref, shallowRef } from 'vue'

import { serialize } from './serialize'

test('unwraps refs, computed and reactive', () => {
  const count = ref(1)
  expect(
    serialize({
      count,
      double: computed(() => count.value * 2),
      form: reactive({
        name: 'a',
        nested: { ok: ref(true) },
      }),
      shallow: shallowRef({ x: 1 }),
    }),
  ).toEqual({
    count: 1,
    double: 2,
    form: { name: 'a', nested: { ok: true } },
    shallow: { x: 1 },
  })
})

test('keeps primitives and stringifies the non-JSON ones', () => {
  expect(
    serialize({
      s: 'x',
      n: 1,
      b: false,
      nil: null,
      u: undefined,
      big: 10n,
      sym: Symbol('s'),
      nan: Number.NaN,
      inf: Number.POSITIVE_INFINITY,
    }),
  ).toEqual({
    s: 'x',
    n: 1,
    b: false,
    nil: null,
    u: undefined,
    big: '10n',
    sym: 'Symbol(s)',
    nan: 'NaN',
    inf: 'Infinity',
  })
})

test('describes functions', () => {
  function named() {}
  expect(serialize({ named, anon: [() => {}][0] })).toEqual(
    {
      named: '[Function named]',
      anon: '[Function anonymous]',
    },
  )
})

test('converts built-ins', () => {
  expect(
    serialize({
      map: new Map<unknown, unknown>([
        ['a', 1],
        [2, ref('b')],
      ]),
      set: new Set([1, 2]),
      date: new Date('2026-01-01T00:00:00.000Z'),
      invalid: new Date('nope'),
      re: /a+/g,
      err: new TypeError('boom'),
    }),
  ).toEqual({
    map: { a: 1, '2': 'b' },
    set: [1, 2],
    date: '2026-01-01T00:00:00.000Z',
    invalid: 'Invalid Date',
    re: '/a+/g',
    err: '[TypeError: boom]',
  })
})

test('marks cycles but keeps shared references', () => {
  const shared = { v: 1 }
  const node: Record<string, unknown> = {
    shared,
    again: shared,
  }
  node.self = node
  expect(serialize(node)).toEqual({
    shared: { v: 1 },
    again: { v: 1 },
    self: '[Circular]',
  })
})

test('limits depth', () => {
  expect(
    serialize({ a: { b: { c: 1 } } }, { maxDepth: 2 }),
  ).toEqual({ a: { b: '[…]' } })
})

test('truncates long strings', () => {
  expect(serialize('abcdef', { maxString: 3 })).toBe('abc…')
})

test('describes component instances', () => {
  const internal = {
    vnode: {},
    appContext: {},
    type: { __name: 'MyComp' },
  }
  expect(
    serialize({ internal, proxy: { $: internal } }),
  ).toEqual({
    internal: '[Component MyComp]',
    proxy: '[Component MyComp]',
  })
})

test('never throws', () => {
  const evil = {
    get boom() {
      throw new Error('nope')
    },
    fine: 1,
  }
  expect(serialize(evil)).toEqual({
    boom: '[Unserializable]',
    fine: 1,
  })
})

test('keeps `__proto__` keys as fields', () => {
  const parsed = JSON.parse('{"__proto__": 1, "a": 2}')
  const map = new Map([['__proto__', 3]])
  expect(JSON.stringify(serialize({ parsed, map }))).toBe(
    '{"parsed":{"__proto__":1,"a":2},"map":{"__proto__":3}}',
  )
})
