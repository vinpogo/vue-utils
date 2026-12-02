import type { Store } from './store'

type RefresherOptions<Client extends object> = {
  store: Pick<Store<Client>, 'clients'>
  request: (id: string) => void
  timeout: number
}

type Round<Client> = {
  id: string
  waiting: Set<Client>
  answered: boolean
  promise: Promise<string>
  done: () => void
}

/**
 * Resolves with the request id (`freshFor`) once every tab has answered it,
 * or after `timeout`. Once a tab has answered, its state may predate a new
 * request, so later requests share one follow-up round instead of joining.
 */
export const createRefresher = <Client extends object>({
  store,
  request,
  timeout,
}: RefresherOptions<Client>) => {
  let round: Round<Client> | undefined
  let followUp: Promise<string> | undefined
  let requests = 0

  const startRound = (): Promise<string> => {
    const id = String(++requests)
    const waiting = new Set(store.clients())
    if (waiting.size === 0) return Promise.resolve(id)

    let resolve!: (id: string) => void
    const promise = new Promise<string>((r) => {
      resolve = r
    })
    const timer = setTimeout(() => current.done(), timeout)
    const current: Round<Client> = {
      id,
      waiting,
      answered: false,
      promise,
      done: () => {
        clearTimeout(timer)
        if (round === current) round = undefined
        resolve(id)
      },
    }
    round = current
    request(id)
    return promise
  }

  const refresh = (): Promise<string> => {
    if (followUp) return followUp
    if (!round) return startRound()
    if (!round.answered) return round.promise
    followUp = round.promise.then(() => {
      followUp = undefined
      return startRound()
    })
    return followUp
  }

  const stopWaiting = (client: Client) => {
    if (!round?.waiting.delete(client)) return
    round.answered = true
    if (round.waiting.size === 0) round.done()
  }

  /** A snapshot counts only if it answers the running round. */
  const settle = (client: Client, requestId?: string) => {
    if (requestId !== undefined && requestId === round?.id)
      stopWaiting(client)
  }

  return { refresh, settle, forget: stopWaiting }
}
