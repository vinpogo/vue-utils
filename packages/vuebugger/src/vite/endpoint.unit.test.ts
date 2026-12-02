import type {
  IncomingMessage,
  ServerResponse,
} from 'node:http'

import { expect, test, vi } from 'vitest'

import { createEndpoint, isLoopback } from './endpoint'
import { createStore } from './store'

const setup = ({
  allowRemote = false,
  answered = true,
} = {}) => {
  const store = createStore<object>()
  const tab = {}
  const snapshot = (
    name: string,
    at: number,
    requestId?: string,
  ) =>
    store.applySnapshot(tab, {
      url: 'http://localhost/',
      entries: [
        {
          uid: 'Foo/useForm-1',
          groupId: 'useForm',
          componentName: 'Foo',
          state: { name },
        },
      ],
      at,
      requestId,
    })
  snapshot('x', 10)
  // like the real refresher: the tab answers the request, or not
  const refresh = vi.fn<() => Promise<string>>(() => {
    if (answered) snapshot('y', 20, 'r1')
    return Promise.resolve('r1')
  })
  const endpoint = createEndpoint({
    store,
    refresh,
    allowRemote,
  })

  const request = async (
    url: string,
    method = 'GET',
    remoteAddress = '127.0.0.1',
  ) => {
    const res = {
      statusCode: 0,
      headers: {} as Record<string, string>,
      body: '',
      setHeader(key: string, value: string) {
        this.headers[key] = value
      },
      end(body: string) {
        this.body = body
      },
    }
    const next = vi.fn<(err?: unknown) => void>()
    await endpoint(
      {
        url,
        method,
        socket: { remoteAddress },
      } as unknown as IncomingMessage,
      res as unknown as ServerResponse,
      next,
    )
    return {
      status: res.statusCode,
      headers: res.headers,
      json: res.body ? JSON.parse(res.body) : undefined,
      next,
    }
  }

  return { request, refresh }
}

test('lists everything after refreshing', async () => {
  const { request, refresh } = setup()
  const res = await request('/')
  expect(refresh).toHaveBeenCalledOnce()
  expect(res.status).toBe(200)
  expect(res.headers['Content-Type']).toBe(
    'application/json',
  )
  expect(res.json.tabs[0]).toMatchObject({
    capturedAt: 20,
    fresh: true,
  })
  expect(
    res.json.tabs[0].groups.useForm['Foo/useForm-1'],
  ).toEqual({ componentName: 'Foo', state: { name: 'y' } })
})

test('marks tabs that did not answer the refresh', async () => {
  const { request } = setup({ answered: false })
  const res = await request('/')
  expect(res.status).toBe(200)
  expect(res.json.tabs[0]).toMatchObject({
    capturedAt: 10,
    fresh: false,
  })
})

test('adds history with ?history= and ?since=', async () => {
  const { request } = setup()
  const entryOf = (json: any) =>
    json.tabs[0].groups.useForm['Foo/useForm-1']

  expect(
    entryOf((await request('/useForm?history=5')).json)
      .history,
  ).toEqual([
    { at: 10, state: { name: 'x' } },
    { at: 20, state: { name: 'y' } },
  ])
  expect(
    entryOf((await request('/?since=11')).json).history,
  ).toEqual([{ at: 20, state: { name: 'y' } }])
})

test('treats a leading // as part of the path', async () => {
  const { request } = setup()
  const res = await request('//useForm')
  expect(res.status).toBe(200)
  expect(Object.keys(res.json.tabs[0].groups)).toEqual([
    'useForm',
  ])
})

test.each([
  '/?history=-1',
  '/?history=abc',
  '/?history=',
  '/?since=1.5',
  '/?since=',
  '/%E0%A4%A',
])(
  'rejects %s with a 400 without refreshing',
  async (path) => {
    const { request, refresh } = setup()
    const res = await request(path)
    expect(res.status).toBe(400)
    expect(res.json.error).toBeTruthy()
    expect(res.next).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
  },
)

test('filters with ?filter=', async () => {
  const { request } = setup()
  expect(
    (await request('/?filter=Foo')).json.tabs,
  ).toHaveLength(1)
  expect(
    (await request('/?filter=nope')).json.tabs,
  ).toEqual([])
})

test('gets by uid (encoded or not) and by group', async () => {
  const { request } = setup()
  for (const path of [
    '/Foo/useForm-1',
    '/Foo%2FuseForm-1',
    '/useForm',
  ]) {
    const res = await request(path)
    expect(res.status).toBe(200)
    expect(
      Object.keys(res.json.tabs[0].groups.useForm),
    ).toEqual(['Foo/useForm-1'])
  }
})

test('404s for unknown ids', async () => {
  const { request } = setup()
  const res = await request('/missing')
  expect(res.status).toBe(404)
  expect(res.json.error).toContain('missing')
})

test('passes non-GET requests on', async () => {
  const { request, refresh } = setup()
  const res = await request('/', 'POST')
  expect(res.next).toHaveBeenCalledOnce()
  expect(refresh).not.toHaveBeenCalled()
})

test.each([
  ['127.0.0.1', true],
  ['127.0.1.1', true],
  ['::1', true],
  ['::ffff:127.0.0.1', true],
  ['192.168.1.20', false],
  ['::ffff:192.168.1.20', false],
  ['fe80::1', false],
  [undefined, false],
])('isLoopback(%s) is %s', (address, expected) => {
  expect(isLoopback(address)).toBe(expected)
})

test('rejects remote callers without refreshing', async () => {
  const { request, refresh } = setup()
  const res = await request('/', 'GET', '192.168.1.20')
  expect(res.status).toBe(403)
  expect(res.json.error).toMatch(/allowRemote/)
  expect(refresh).not.toHaveBeenCalled()
})

test('serves remote callers with allowRemote', async () => {
  const { request } = setup({ allowRemote: true })
  const res = await request('/', 'GET', '192.168.1.20')
  expect(res.status).toBe(200)
})
