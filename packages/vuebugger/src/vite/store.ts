import type {
  SerializedEntry,
  SnapshotPayload,
} from '../protocol'

type Tab = {
  url: string
  entries: Map<string, SerializedEntry>
}

export type GroupedEntries = Record<
  string,
  Record<string, Omit<SerializedEntry, 'uid' | 'groupId'>>
>

export type QueryResult = {
  tabs: { url: string; groups: GroupedEntries }[]
}

/**
 * Latest known vuebugger state, per connected browser tab.
 * `client` is any stable per-connection identity (vite's ws client).
 */
export const createStore = <Client extends object>() => {
  const tabs = new Map<Client, Tab>()

  const getTab = (client: Client) => {
    let tab = tabs.get(client)
    if (!tab) {
      tab = { url: '', entries: new Map() }
      tabs.set(client, tab)
    }
    return tab
  }

  const applySnapshot = (
    client: Client,
    { url, entries }: SnapshotPayload,
  ) => {
    tabs.set(client, {
      url,
      entries: new Map(entries.map((e) => [e.uid, e])),
    })
  }

  const upsert = (
    client: Client,
    entry: SerializedEntry,
  ) => {
    getTab(client).entries.set(entry.uid, entry)
  }

  const remove = (client: Client, uid: string) => {
    tabs.get(client)?.entries.delete(uid)
  }

  const dropClient = (client: Client) => {
    tabs.delete(client)
  }

  const query = (
    predicate?: (entry: SerializedEntry) => boolean,
  ): QueryResult => ({
    tabs: tabs
      .values()
      .map(({ url, entries }) => {
        const groups: GroupedEntries = {}
        for (const entry of entries.values()) {
          if (predicate && !predicate(entry)) continue
          const { uid, groupId, ...rest } = entry
          groups[groupId] ??= {}
          groups[groupId][uid] = rest
        }
        return { url, groups }
      })
      // when narrowing, tabs without matches are noise
      .filter(
        ({ groups }) =>
          !predicate || Object.keys(groups).length > 0,
      )
      .toArray(),
  })

  /** Same matching rule as the devtools inspector tree filter. */
  const filter = (term = '') =>
    query(
      term
        ? ({ uid, groupId }) =>
            uid.includes(term) || groupId.includes(term)
        : undefined,
    )

  /** Exact uid, or every entry of a group. */
  const get = (id: string) =>
    query(
      ({ uid, groupId }) => uid === id || groupId === id,
    )

  return {
    applySnapshot,
    upsert,
    remove,
    dropClient,
    filter,
    get,
  }
}

export type Store<Client extends object = object> =
  ReturnType<typeof createStore<Client>>
