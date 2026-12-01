import { setupDevToolsPlugin } from '@vue/devtools-api'
import type { App } from 'vue'
import { isReadonly, toValue } from 'vue'

import { INSPECTOR_ID, TIMELINE_ID } from './constants'
import { byGroupId, byUid, onUpdate } from './registry'
import type {
  DevtoolsApi,
  DevtoolsApiHandler,
  VuebuggerEntry,
} from './types'

export const handleGetInspectorTree: DevtoolsApiHandler<
  'getInspectorTree'
> = (payload) => {
  if (payload.inspectorId === INSPECTOR_ID) {
    const term = payload.filter
    payload.rootNodes = byGroupId
      .entries()
      .filter(
        ([groupId, uids]) =>
          groupId.includes(term) ||
          uids.values().some((uid) => uid.includes(term)),
      )
      .map(([groupId, uids]) => ({
        id: groupId,
        label: groupId,
        children: uids
          .values()
          .filter((uid) => uid.includes(term))
          .map((uid) => ({
            id: uid,
            label: uid,
          }))
          .toArray(),
      }))
      .toArray()
  }
}

export const handleGetInspectorState =
  (
    api: DevtoolsApi,
  ): DevtoolsApiHandler<'getInspectorState'> =>
  (payload) => {
    if (payload.inspectorId === INSPECTOR_ID) {
      const entry = byUid.get(payload.nodeId)
      const group = byGroupId.get(payload.nodeId)
      if (group) {
        api.unhighlightElement()
        payload.state = group.values().reduce(
          (res, uid) => {
            const { debugState } = byUid.get(uid)!
            res[uid] = Object.entries(debugState).map(
              ([key, value]) => ({
                key,
                value: toValue(value),
              }),
            )
            return res
          },
          {} as Record<
            string,
            { key: string; value: any }[]
          >,
        )
        return
      }
      if (entry) {
        payload.state = {
          [payload.nodeId]: Object.entries(
            entry.debugState,
          ).map(([key, value]) => ({
            key,
            value,
            editable: !isReadonly(value),
          })),
        }
        if (entry.componentInstance)
          api.highlightElement(entry.componentInstance)
      }
    }
  }

export const handleInspectComponent: DevtoolsApiHandler<
  'inspectComponent'
> = (payload) => {
  const entries = byUid
    .values()
    .filter(
      (entry) =>
        entry.componentInstance ===
        payload.componentInstance,
    )
    .flatMap((entry) => {
      return Object.entries(entry.debugState).map(
        ([key, value]) => ({
          type: entry.uid,
          key,
          value,
          editable: false, // cannot edit anyways
        }),
      )
    })
    .toArray()
  payload.instanceData.state.push(...entries)
}

export const handleEditInspectorState: DevtoolsApiHandler<
  'editInspectorState'
> = (payload) => {
  if (payload.inspectorId === INSPECTOR_ID) {
    const uid = payload.nodeId
    const entry = byUid.get(uid)
    if (!entry) return
    payload.set(entry.debugState)
  }
}

// Leaves out componentInstance: devtools would serialize the whole instance
// on every state change.
export const toTimelineEvent = ({
  uid,
  groupId,
  componentName,
  debugState,
}: VuebuggerEntry) => ({
  data: { uid, groupId, componentName, state: debugState },
  title: `${uid} state change`,
  groupId: uid,
})

export function setupComposableDevtools<T>(app: App<T>) {
  console.log('🐞 Vuebugger ready to use')
  setupDevToolsPlugin(
    {
      id: 'composables-debugger',
      label: 'Composables',
      logo: 'https://raw.githubusercontent.com/vinpogo/vuebugger/main/logo.png',
      app,
    },
    (api) => {
      api.addInspector({
        id: INSPECTOR_ID,
        label: 'Vuebugger',
        icon: 'https://raw.githubusercontent.com/vinpogo/vuebugger/main/logo.png',
        treeFilterPlaceholder:
          'Search by composable or component name...',
      })
      api.addTimelineLayer({
        id: TIMELINE_ID,
        label: 'Vuebugger',
        color: 155,
      })

      onUpdate((entry: VuebuggerEntry) => {
        api.sendInspectorTree(INSPECTOR_ID)
        api.sendInspectorState(INSPECTOR_ID)
        api.notifyComponentUpdate(entry.componentInstance)
        api.addTimelineEvent({
          layerId: TIMELINE_ID,
          event: {
            time: api.now(),
            ...toTimelineEvent(entry),
          },
        })
      })

      api.on.getInspectorTree(handleGetInspectorTree)
      api.on.getInspectorState(handleGetInspectorState(api))
      api.on.inspectComponent(handleInspectComponent)
      api.on.editInspectorState(handleEditInspectorState)
    },
  )
}
