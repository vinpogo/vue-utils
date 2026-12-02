import type {
  IncomingMessage,
  ServerResponse,
} from 'node:http'

import type { QueryOptions, Store } from './store'

type EndpointOptions = {
  store: Pick<Store, 'filter' | 'get'>
  /** Ask connected tabs for fresh snapshots before answering; resolves with `freshAfter`. */
  refresh: () => Promise<number>
  /** Answer requests from other machines too. Defaults to false. */
  allowRemote?: boolean
}

class BadRequest extends Error {}

const parseCount = (
  params: URLSearchParams,
  name: string,
) => {
  const raw = params.get(name)
  if (raw === null) return undefined
  const value = Number(raw)
  if (
    raw.trim() === '' ||
    !Number.isInteger(value) ||
    value < 0
  )
    throw new BadRequest(
      `\`${name}\` must be a non-negative integer`,
    )
  return value
}

// not resolved against a base, which would read a leading `//` as a host
const parseUrl = (path = '/') => {
  try {
    return new URL(`http://localhost${path}`)
  } catch {
    throw new BadRequest('Malformed URL')
  }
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
 * - `?history=<n>` / `?since=<ms>`: add each entry's recent changes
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
      const url = parseUrl(req.url)
      const id = decodeURIComponent(
        url.pathname.replace(/^\/+|\/+$/g, ''),
      )
      const options: QueryOptions = {
        history: parseCount(url.searchParams, 'history'),
        since: parseCount(url.searchParams, 'since'),
      }

      options.freshAfter = await refresh()

      if (!id)
        return sendJson(
          res,
          200,
          store.filter(
            url.searchParams.get('filter') ?? '',
            options,
          ),
        )

      const result = store.get(id, options)
      if (result.tabs.length === 0)
        return sendJson(res, 404, {
          error: `No vuebugger entry or group with id "${id}"`,
        })
      sendJson(res, 200, result)
    } catch (err) {
      if (
        err instanceof BadRequest ||
        err instanceof URIError
      )
        return sendJson(res, 400, {
          error:
            err instanceof URIError
              ? 'Malformed id'
              : err.message,
        })
      next(err)
    }
  }
