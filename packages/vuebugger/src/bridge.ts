import {
  EVENT_DETACH,
  EVENT_REMOVE,
  EVENT_SNAPSHOT,
  EVENT_UPSERT,
  type SerializedEntry,
  type VuebuggerHook,
} from './protocol'
import { byUid, onUpdate } from './registry'
import { serialize } from './serialize'
import type { VuebuggerEntry } from './types'

export type BridgeOptions = { delay?: number }

const toSerialized = (
  entry: VuebuggerEntry,
): SerializedEntry => ({
  uid: entry.uid,
  groupId: entry.groupId,
  componentName: entry.componentName,
  state: serialize(entry.debugState),
})

/**
 * Streams the registry to the dev server through the hook.
 * Returns a disposer.
 */
export const connectBridge = (
  hook: VuebuggerHook,
  { delay = 100 }: BridgeOptions = {},
) => {
  // throttled, not debounced: a value that keeps changing is still sent
  const throttles = new Map<
    string,
    {
      timer: ReturnType<typeof setTimeout>
      changed: boolean
    }
  >()

  const send = (uid: string) => {
    const entry = byUid.get(uid)
    if (entry)
      hook.send(EVENT_UPSERT, {
        entry: toSerialized(entry),
        at: Date.now(),
      })
    else hook.send(EVENT_REMOVE, { uid })
  }

  const startThrottle = (uid: string) => {
    const throttle = {
      changed: false,
      timer: setTimeout(() => {
        throttles.delete(uid)
        if (!throttle.changed) return
        send(uid)
        startThrottle(uid)
      }, delay),
    }
    throttles.set(uid, throttle)
  }

  const sendSnapshot = (requestId?: string) => {
    throttles.forEach(({ timer }) => clearTimeout(timer))
    throttles.clear()
    hook.send(EVENT_SNAPSHOT, {
      url: globalThis.location?.href ?? '',
      entries: byUid.values().map(toSerialized).toArray(),
      at: Date.now(),
      ...(requestId === undefined ? {} : { requestId }),
    })
  }

  const offUpdate = onUpdate(
    ({ uid, sendsEveryChange }) => {
      if (sendsEveryChange) return send(uid)
      const throttle = throttles.get(uid)
      if (throttle) {
        throttle.changed = true
        return
      }
      send(uid)
      startThrottle(uid)
    },
  )
  const offRequest = hook.onRequest(({ id }) =>
    sendSnapshot(id),
  )

  sendSnapshot()

  return () => {
    offUpdate()
    offRequest()
    throttles.forEach(({ timer }) => clearTimeout(timer))
    throttles.clear()
    // the socket may outlive the app (e.g. app.unmount())
    hook.send(EVENT_DETACH, {})
  }
}
