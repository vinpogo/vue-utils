import type {
  IncomingMessage,
  ServerResponse,
} from 'node:http'

import { expect, test, vi } from 'vitest'

import { createEndpoint } from './endpoint'
import { createStore } from './store'

const setup = () => {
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
  const endpoint = createEndpoint({ store, refresh })

  const request = async (url: string, method = 'GET') => {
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
      { url, method } as IncomingMessage,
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
