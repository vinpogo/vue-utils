import type { Plugin, WebSocketClient } from 'vite'

import {
  EVENT_DETACH,
  EVENT_REMOVE,
  EVENT_REQUEST,
  EVENT_SNAPSHOT,
  EVENT_UPSERT,
  type RemovePayload,
  type RequestPayload,
  type SnapshotPayload,
  type UpsertPayload,
} from '../protocol'
import { createEndpoint } from './endpoint'
import { createRefresher } from './refresh'
import { createStore } from './store'

export type VuebuggerAgentOptions = {
  /** Endpoint path. Defaults to `/__vuebugger/state`. */
  path?: string
  /** Longest wait for a tab to reply (ms). Defaults to 1000. */
  refreshTimeout?: number
  /** Changes kept per entry. Defaults to 50. */
  historySize?: number
  /**
   * Serve state to callers on other machines (e.g. with `vite --host`).
   * Defaults to false: only loopback requests are answered.
   */
  allowRemote?: boolean
}

const VIRTUAL_ID = 'virtual:vuebugger-client'
const RESOLVED_ID = `\0${VIRTUAL_ID}`
const RUNTIME_IMPORT =
  /(?:\bfrom|\bimport\s*\(?)\s*['"]@vingy\/vuebugger['"]/

// Runs in the browser as a vite-served module, so it gets `import.meta.hot`
// (pre-bundled deps like the runtime itself do not).
const clientCode = `
if (import.meta.hot) {
  const hot = import.meta.hot
  const listeners = new Set()
  hot.on(${JSON.stringify(EVENT_REQUEST)}, (request) => listeners.forEach((cb) => cb(request)))
  globalThis.__VUEBUGGER_HOOK__ = {
    send: (event, payload) => hot.send(event, payload),
    onRequest: (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
  }
}
`

/**
 * Dev-only vite plugin exposing vuebugger's tracked state over HTTP,
 * so agents (or anyone with curl) can read it.
 */
export const vuebuggerAgent = (
  options: VuebuggerAgentOptions = {},
): Plugin => {
  const path = options.path ?? '/__vuebugger/state'
  const refreshTimeout = options.refreshTimeout ?? 1000
  let base = '/'

  return {
    name: 'vuebugger:agent',
    apply: 'serve',

    configResolved(config) {
      base = config.base
    },

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
    },

    load(id) {
      if (id === RESOLVED_ID) return clientCode
    },

    // for HTML Vite doesn't serve; appended so source map lines stay put
    transform(code, id, transformOptions) {
      if (
        transformOptions?.ssr ||
        id.startsWith('\0') ||
        id.includes('/node_modules/') ||
        !RUNTIME_IMPORT.test(code)
      )
        return
      return `${code}\nimport ${JSON.stringify(VIRTUAL_ID)};\n`
    },

    transformIndexHtml() {
      return [
        {
          tag: 'script',
          attrs: {
            type: 'module',
            src: `${base}@id/__x00__${VIRTUAL_ID}`,
          },
          injectTo: 'head-prepend',
        },
      ]
    },

    configureServer(server) {
      const store = createStore<WebSocketClient>({
        historySize: options.historySize,
      })
      const refresher = createRefresher({
        store,
        request: (id) =>
          server.ws.send(EVENT_REQUEST, {
            id,
          } satisfies RequestPayload),
        timeout: refreshTimeout,
      })

      // forget a tab once its socket closes (reload, navigation, close)
      const tracked = new WeakSet<WebSocketClient>()
      const track = (client: WebSocketClient) => {
        if (tracked.has(client)) return
        tracked.add(client)
        client.socket.once('close', () => {
          store.dropClient(client)
          refresher.forget(client)
        })
      }

      server.ws.on(
        EVENT_SNAPSHOT,
        (payload: SnapshotPayload, client) => {
          track(client)
          store.applySnapshot(client, payload)
          refresher.settle(client, payload.requestId)
        },
      )
      server.ws.on(
        EVENT_UPSERT,
        ({ entry, at }: UpsertPayload, client) => {
          track(client)
          store.upsert(client, entry, at)
        },
      )
      server.ws.on(
        EVENT_REMOVE,
        ({ uid }: RemovePayload, client) =>
          store.remove(client, uid),
      )
      server.ws.on(EVENT_DETACH, (_, client) => {
        store.dropClient(client)
        refresher.forget(client)
      })

      server.middlewares.use(
        path,
        createEndpoint({
          store,
          refresh: refresher.refresh,
          allowRemote: options.allowRemote,
        }),
      )

      const printUrls = server.printUrls.bind(server)
      server.printUrls = () => {
        printUrls()
        const local = server.resolvedUrls?.local[0]
        if (local)
          server.config.logger.info(
            `  ➜  Vuebugger: ${new URL(local).origin}${path}`,
          )
      }
    },
  }
}

export default vuebuggerAgent
