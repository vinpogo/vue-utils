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
    // Array.from: iterator helpers need Node 22+
    tabs: Array.from(tabs.values(), ({ url, entries }) => {
      // Maps, not objects: ids come from the browser and
      // could be `__proto__`
      const groups = new Map<
        string,
        Map<string, GroupedEntries[string][string]>
      >()
      for (const entry of entries.values()) {
        if (predicate && !predicate(entry)) continue
        const { uid, groupId, ...rest } = entry
        let group = groups.get(groupId)
        if (!group) {
          group = new Map()
          groups.set(groupId, group)
        }
        group.set(uid, rest)
      }
      return { url, groups }
    })
      // when narrowing, tabs without matches are noise
      .filter(({ groups }) => !predicate || groups.size > 0)
      // fromEntries defines own properties, so `__proto__` stays a key
      .map(({ url, groups }) => ({
        url,
        groups: Object.fromEntries(
          Array.from(groups, ([groupId, group]) => [
            groupId,
            Object.fromEntries(group),
          ]),
        ),
      })),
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
