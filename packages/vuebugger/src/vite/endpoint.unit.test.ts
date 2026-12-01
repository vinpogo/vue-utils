import type {
  IncomingMessage,
  ServerResponse,
} from 'node:http'

import { expect, test, vi } from 'vitest'

import { createEndpoint, isLoopback } from './endpoint'
import { createStore } from './store'

const setup = ({ allowRemote = false } = {}) => {
  const store = createStore<object>()
  store.applySnapshot(
    {},
    {
      url: 'http://localhost/',
      entries: [
        {
          uid: 'Foo/useForm-1',
          groupId: 'useForm',
          componentName: 'Foo',
          state: { name: 'x' },
        },
      ],
    },
  )
  const refresh = vi.fn<() => Promise<void>>(() =>
    Promise.resolve(),
  )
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
  expect(
    res.json.tabs[0].groups.useForm['Foo/useForm-1'],
  ).toEqual({ componentName: 'Foo', state: { name: 'x' } })
})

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
