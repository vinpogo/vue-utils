import type {
  IncomingMessage,
  ServerResponse,
} from 'node:http'

import type { Store } from './store'

type EndpointOptions = {
  store: Pick<Store, 'filter' | 'get'>
  /** Ask connected tabs for fresh snapshots before answering. */
  refresh: () => Promise<void>
}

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
 */
export const createEndpoint =
  ({ store, refresh }: EndpointOptions) =>
  async (
    req: IncomingMessage,
    res: ServerResponse,
    next: (err?: unknown) => void,
  ) => {
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return next()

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
