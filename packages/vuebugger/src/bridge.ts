import {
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
  const timers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >()

  // deep watchers fire often, only send the latest state per uid
  const flush = (uid: string) => {
    timers.delete(uid)
    const entry = byUid.get(uid)
    if (entry)
      hook.send(EVENT_UPSERT, {
        entry: toSerialized(entry),
      })
    else hook.send(EVENT_REMOVE, { uid })
  }

  const sendSnapshot = (
    entries = byUid.values().map(toSerialized).toArray(),
  ) => {
    timers.forEach(clearTimeout)
    timers.clear()
    hook.send(EVENT_SNAPSHOT, {
      url: globalThis.location?.href ?? '',
      entries,
    })
  }

  const offUpdate = onUpdate(({ uid }) => {
    clearTimeout(timers.get(uid))
    timers.set(
      uid,
      setTimeout(() => flush(uid), delay),
    )
  })
  const offRequest = hook.onRequest(() => sendSnapshot())

  sendSnapshot()

  return () => {
    offUpdate()
    offRequest()
    // the socket may outlive the app (e.g. app.unmount()), so clear
    // the server's copy instead of leaving stale state behind
    sendSnapshot([])
  }
}
