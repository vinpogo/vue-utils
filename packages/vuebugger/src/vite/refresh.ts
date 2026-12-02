import type { Store } from './store'

type RefresherOptions<Client extends object> = {
  store: Pick<Store<Client>, 'lastSnapshot' | 'clients'>
  request: () => void
  timeout: number
}

type Round<Client> = {
  waiting: Set<Client>
  answered: boolean
  promise: Promise<number>
  done: () => void
}

/**
 * Resolves with `freshAfter` once every tab has answered, or after `timeout`.
 * Once a tab has answered, its state may predate a new request, so later
 * requests share one follow-up round instead of joining.
 */
export const createRefresher = <Client extends object>({
  store,
  request,
  timeout,
}: RefresherOptions<Client>) => {
  let round: Round<Client> | undefined
  let followUp: Promise<number> | undefined

  const startRound = (): Promise<number> => {
    const asked = store.lastSnapshot()
    const waiting = new Set(store.clients())
    if (waiting.size === 0) return Promise.resolve(asked)

    let resolve!: (snapshot: number) => void
    const promise = new Promise<number>((r) => {
      resolve = r
    })
    const timer = setTimeout(() => current.done(), timeout)
    const current: Round<Client> = {
      waiting,
      answered: false,
      promise,
      done: () => {
        clearTimeout(timer)
        if (round === current) round = undefined
        resolve(asked)
      },
    }
    round = current
    request()
    return promise
  }

  const refresh = (): Promise<number> => {
    if (followUp) return followUp
    if (!round) return startRound()
    if (!round.answered) return round.promise
    followUp = round.promise.then(() => {
      followUp = undefined
      return startRound()
    })
    return followUp
  }

  const settle = (client: Client) => {
    if (!round?.waiting.delete(client)) return
    round.answered = true
    if (round.waiting.size === 0) round.done()
  }

  return { refresh, settle }
}
