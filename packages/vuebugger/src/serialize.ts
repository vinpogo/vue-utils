import { isRef, toRaw, unref } from 'vue'

export type SerializeOptions = {
  maxDepth?: number
  maxString?: number
}

type Context = Required<SerializeOptions> & {
  seen: WeakSet<object>
}

const describeElement = (el: Element) => {
  const id = el.id ? `#${el.id}` : ''
  const classes = el.classList.length
    ? `.${[...el.classList].join('.')}`
    : ''
  return `<${el.tagName.toLowerCase()}${id}${classes}>`
}

const componentName = (instance: any): string =>
  instance?.type?.name ||
  instance?.type?.__name ||
  'Anonymous'

const isComponentInternalInstance = (value: any) =>
  'vnode' in value && 'appContext' in value

// public component instances expose the internal instance via `$`
const isComponentPublicInstance = (value: any) =>
  '$' in value &&
  typeof value.$ === 'object' &&
  value.$ !== null &&
  isComponentInternalInstance(value.$)

const truncate = (value: string, ctx: Context) =>
  value.length > ctx.maxString
    ? `${value.slice(0, ctx.maxString)}…`
    : value

const walk = (
  input: unknown,
  depth: number,
  ctx: Context,
): unknown => {
  const value = isRef(input) ? unref(input) : input

  switch (typeof value) {
    case 'string':
      return truncate(value, ctx)
    case 'number':
      return Number.isFinite(value) ? value : String(value)
    case 'boolean':
      return value
    case 'undefined':
      return undefined
    case 'bigint':
      return `${value}n`
    case 'symbol':
      return value.toString()
    case 'function':
      return `[Function ${value.name || 'anonymous'}]`
  }

  if (value === null) return null

  const raw = toRaw(value as object)

  if (typeof Node !== 'undefined' && raw instanceof Node) {
    return raw instanceof Element
      ? describeElement(raw)
      : `[${raw.nodeName}]`
  }
  if (isComponentInternalInstance(raw))
    return `[Component ${componentName(raw)}]`
  if (isComponentPublicInstance(raw))
    return `[Component ${componentName((raw as any).$)}]`
  if (raw instanceof Date)
    return Number.isNaN(raw.getTime())
      ? 'Invalid Date'
      : raw.toISOString()
  if (raw instanceof RegExp) return raw.toString()
  if (raw instanceof Error)
    return `[${raw.name}: ${truncate(raw.message, ctx)}]`

  if (ctx.seen.has(raw)) return '[Circular]'
  if (depth >= ctx.maxDepth) return '[…]'

  ctx.seen.add(raw)
  try {
    if (raw instanceof Map) {
      const result: Record<string, unknown> =
        Object.create(null)
      for (const [key, entry] of raw) {
        const k =
          typeof key === 'string'
            ? key
            : JSON.stringify(walk(key, depth + 1, ctx))
        result[k] = walk(entry, depth + 1, ctx)
      }
      return result
    }
    if (raw instanceof Set)
      return [...raw].map((entry) =>
        walk(entry, depth + 1, ctx),
      )
    if (Array.isArray(raw))
      return raw.map((entry) => walk(entry, depth + 1, ctx))

    const result: Record<string, unknown> =
      Object.create(null)
    for (const key of Object.keys(raw)) {
      try {
        result[key] = walk(
          (raw as Record<string, unknown>)[key],
          depth + 1,
          ctx,
        )
      } catch {
        // e.g. throwing getters
        result[key] = '[Unserializable]'
      }
    }
    return result
  } finally {
    // only ancestors count as circular, shared references are fine
    ctx.seen.delete(raw)
  }
}

/**
 * Turns arbitrary (reactive) state into a JSON-safe value.
 * Never throws.
 */
export const serialize = (
  value: unknown,
  options: SerializeOptions = {},
): unknown => {
  try {
    return walk(value, 0, {
      maxDepth: options.maxDepth ?? 6,
      maxString: options.maxString ?? 1000,
      seen: new WeakSet(),
    })
  } catch {
    return '[Unserializable]'
  }
}
