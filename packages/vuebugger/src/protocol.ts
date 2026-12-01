// Shared between the browser runtime and the vite plugin (node).
// Keep this file free of runtime dependencies.

export const EVENT_SNAPSHOT = 'vuebugger:snapshot'
export const EVENT_UPSERT = 'vuebugger:upsert'
export const EVENT_REMOVE = 'vuebugger:remove'
export const EVENT_REQUEST = 'vuebugger:request'

export type SerializedEntry = {
  uid: string
  groupId: string
  componentName: string
  state: unknown
}

export type SnapshotPayload = {
  url: string
  entries: SerializedEntry[]
}
export type UpsertPayload = { entry: SerializedEntry }
export type RemovePayload = { uid: string }

export type BridgeMessages = {
  [EVENT_SNAPSHOT]: SnapshotPayload
  [EVENT_UPSERT]: UpsertPayload
  [EVENT_REMOVE]: RemovePayload
}

/**
 * Installed on `globalThis.__VUEBUGGER_HOOK__` by the vite plugin's
 * client module. The runtime only talks to the dev server through it.
 */
export type VuebuggerHook = {
  send: <E extends keyof BridgeMessages>(
    event: E,
    payload: BridgeMessages[E],
  ) => void
  onRequest: (cb: () => void) => () => void
}
