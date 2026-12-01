import type {
  IncomingMessage,
  ServerResponse,
} from 'node:http'

import type { Store } from './store'

type EndpointOptions = {
  store: Pick<Store, 'filter' | 'get'>
  /** Ask connected tabs for fresh snapshots before answering. */
  refresh: () => Promise<void>
  /** Answer requests from other machines too. Defaults to false. */
  allowRemote?: boolean
}

/** Loopback addresses, including IPv4-mapped IPv6 (`::ffff:127.0.0.1`). */
export const isLoopback = (address: string | undefined) =>
  !!address &&
  (address === '::1' || /^(::ffff:)?127\./.test(address))

const sendJson = (
  res: ServerResponse,
  status: number,
  body: unknown,
) => {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body, null, 2))
}

/**
 * Connect middleware, mounted on the endpoint path (connect strips it):
 * - `GET /?filter=<term>`: every entry whose uid or group matches
 * - `GET /<id>`: an exact uid, or all entries of a group (404 if none)
 * Non-loopback callers get 403 unless `allowRemote` is set.
 */
export const createEndpoint =
  ({
    store,
    refresh,
    allowRemote = false,
  }: EndpointOptions) =>
  async (
    req: IncomingMessage,
    res: ServerResponse,
    next: (err?: unknown) => void,
  ) => {
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return next()

    // `vite --host` exposes the dev server to the network; tracked state
    // can be sensitive, so only the local machine may read it by default
    if (
      !allowRemote &&
      !isLoopback(req.socket?.remoteAddress)
    )
      return sendJson(res, 403, {
        error:
          'vuebugger state is only served to localhost. Set `allowRemote: true` in vuebuggerAgent() to change this.',
      })

    try {
      const url = new URL(
        req.url ?? '/',
        'http://localhost',
      )
      const id = decodeURIComponent(
        url.pathname.replace(/^\/+|\/+$/g, ''),
      )

      await refresh()

      if (!id)
        return sendJson(
          res,
          200,
          store.filter(
            url.searchParams.get('filter') ?? '',
          ),
        )

      const result = store.get(id)
      if (result.tabs.length === 0)
        return sendJson(res, 404, {
          error: `No vuebugger entry or group with id "${id}"`,
        })
      sendJson(res, 200, result)
    } catch (err) {
      next(err)
    }
  }
