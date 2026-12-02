import type {
  SerializedEntry,
  SnapshotPayload,
} from '../protocol'

export type HistoryRecord = { at: number; state: unknown }

type StoredEntry = {
  entry: SerializedEntry
  history: HistoryRecord[]
  json: string
}

type Tab = {
  url: string
  entries: Map<string, StoredEntry>
  capturedAt: number
  /** Store-wide number of its latest full snapshot */
  snapshot: number
}

export type QueriedEntry = Omit<
  SerializedEntry,
  'uid' | 'groupId'
> & { history?: HistoryRecord[] }

export type GroupedEntries = Record<
  string,
  Record<string, QueriedEntry>
>

export type QueriedTab = {
  url: string
  capturedAt: number
  fresh?: boolean
  groups: GroupedEntries
}

export type QueryResult = { tabs: QueriedTab[] }

export type QueryOptions = {
  /** A `lastSnapshot()` number: tabs that sent a snapshot since are fresh */
  freshAfter?: number
  history?: number
  since?: number
}

export type StoreOptions = { historySize?: number }

/**
 * Latest known vuebugger state and recent changes, per connected browser tab.
 * `client` is any stable per-connection identity (vite's ws client).
 */
export const createStore = <Client extends object>({
  historySize = 50,
}: StoreOptions = {}) => {
  const tabs = new Map<Client, Tab>()
  let snapshots = 0

  const record = (
    entries: Map<string, StoredEntry>,
    entry: SerializedEntry,
    at: number,
  ) => {
    const json = JSON.stringify(entry.state)
    const stored = entries.get(entry.uid)
    if (!stored) {
      entries.set(entry.uid, {
        entry,
        history: [{ at, state: entry.state }],
        json,
      })
      return
    }
    stored.entry = entry
    // a requested snapshot repeats unchanged state
    if (json === stored.json) return
    stored.json = json
    stored.history.push({ at, state: entry.state })
    if (stored.history.length > historySize)
      stored.history.shift()
  }

  const applySnapshot = (
    client: Client,
    { url, entries, at }: SnapshotPayload,
  ) => {
    const previous = tabs.get(client)?.entries
    const next = new Map<string, StoredEntry>()
    for (const entry of entries) {
      const stored = previous?.get(entry.uid)
      if (stored) next.set(entry.uid, stored)
      record(next, entry, at)
    }
    tabs.set(client, {
      url,
      entries: next,
      capturedAt: at,
      snapshot: ++snapshots,
    })
  }

  const upsert = (
    client: Client,
    entry: SerializedEntry,
    at: number,
  ) => {
    let tab = tabs.get(client)
    if (!tab) {
      tab = {
        url: '',
        entries: new Map(),
        capturedAt: at,
        snapshot: 0,
      }
      tabs.set(client, tab)
    }
    record(tab.entries, entry, at)
  }

  const remove = (client: Client, uid: string) => {
    tabs.get(client)?.entries.delete(uid)
  }

  const dropClient = (client: Client) => {
    tabs.delete(client)
  }

  const lastSnapshot = () => snapshots

  const clients = () => Array.from(tabs.keys())

  const selectHistory = (
    history: HistoryRecord[],
    { history: limit, since }: QueryOptions,
  ) => {
    // inclusive: a change can share its millisecond with `since`
    const after =
      since === undefined
        ? history
        : history.filter(({ at }) => at >= since)
    if (limit === undefined) return after
    return limit === 0 ? [] : after.slice(-limit)
  }

  const query = (
    predicate:
      | ((entry: SerializedEntry) => boolean)
      | undefined,
    options: QueryOptions = {},
  ): QueryResult => {
    const withHistory =
      options.history !== undefined ||
      options.since !== undefined
    return {
      // Array.from: iterator helpers need Node 22+
      tabs: Array.from(tabs.values(), (tab) => {
        // Maps, not objects: ids come from the browser and
        // could be `__proto__`
        const groups = new Map<
          string,
          Map<string, QueriedEntry>
        >()
        for (const {
          entry,
          history,
        } of tab.entries.values()) {
          if (predicate && !predicate(entry)) continue
          const { uid, groupId, ...rest } = entry
          let group = groups.get(groupId)
          if (!group) {
            group = new Map()
            groups.set(groupId, group)
          }
          group.set(
            uid,
            withHistory
              ? {
                  ...rest,
                  history: selectHistory(history, options),
                }
              : rest,
          )
        }
        return { tab, groups }
      })
        // when narrowing, tabs without matches are noise
        .filter(
          ({ groups }) => !predicate || groups.size > 0,
        )
        // fromEntries defines own properties, so `__proto__` stays a key
        .map(({ tab, groups }) => ({
          url: tab.url,
          capturedAt: tab.capturedAt,
          ...(options.freshAfter === undefined
            ? {}
            : { fresh: tab.snapshot > options.freshAfter }),
          groups: Object.fromEntries(
            Array.from(groups, ([groupId, group]) => [
              groupId,
              Object.fromEntries(group),
            ]),
          ),
        })),
    }
  }

  /** Same matching rule as the devtools inspector tree filter. */
  const filter = (term = '', options?: QueryOptions) =>
    query(
      term
        ? ({ uid, groupId }) =>
            uid.includes(term) || groupId.includes(term)
        : undefined,
      options,
    )

  /** Exact uid, or every entry of a group. */
  const get = (id: string, options?: QueryOptions) =>
    query(
      ({ uid, groupId }) => uid === id || groupId === id,
      options,
    )

  return {
    applySnapshot,
    upsert,
    remove,
    dropClient,
    lastSnapshot,
    clients,
    filter,
    get,
  }
}

export type Store<Client extends object = object> =
  ReturnType<typeof createStore<Client>>
