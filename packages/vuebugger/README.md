# Vuebugger

Vue devtools provide an easy way to inspect component state. But when having something like a composable, you actually need to catch all the returned values in order for them to show up in the devtools. This is where this package can come in handy.

## Features

- Debug composables and reactive state easily
- Inactive in production builds; define `__ENABLE_VUEBUGGER__` to drop its code entirely (see [Production usage](#production-usage))
- Simple API: just call `debug(name, state)`
- Opt-in production mode via `__ENABLE_VUEBUGGER__`
- Conditionally register state with `debug(name, state, { enable })`

## Quick start

```bash
pnpm add -D @vingy/vuebugger
```

Register the plugin in your app:

```ts
import Vuebugger from '@vingy/vuebugger'

createApp(App).use(Vuebugger)
```

## Usage

### Basic usage

`debug()` registers values from composables so they show up in Vue Devtools.

```ts
import { debug } from '@vingy/vuebugger'

export const useFoo = (initial: number) => {
  const multiplier = ref(1) // not easy to debug if something goes wrong

  const inc = () => multiplier.value++
  const dec = () => multiplier.value--

  const value = computed(() => initial * multiplier.value)

  debug('useFoo', { multiplier }) // now visible in devtools

  return { value, inc, dec }
}
```

### Options

`debug()` accepts an optional third argument:

| Option   | Type                        | Default     | Description                                                                                                                      |
| -------- | --------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `enable` | `MaybeRefOrGetter<boolean>` | `undefined` | Only register state when truthy. When reactive, the entry is added and removed from devtools automatically as the value changes. |

### Lifetime of an entry

Inside a component's `setup()` or any other effect scope (for example a Pinia store), an entry is removed when that scope is disposed.

Outside any scope (module level, event handlers), there is nothing to tie the entry to. Vuebugger then keeps **one entry per `groupId`**: calling `debug()` again with the same `groupId` replaces the previous entry. Use distinct `groupId`s for unrelated module-level state.

See the demo app in [demo/](../../demo/).

## Agent access

Coding agents can't open Vue Devtools. The `vuebuggerAgent()` Vite plugin lets them read the state registered with `debug()` from the dev server, and the vuebugger skill teaches them how.

```ts
// vite.config.ts
import { vuebuggerAgent } from '@vingy/vuebugger/vite'

export default defineConfig({
  plugins: [vue(), vuebuggerAgent()],
})
```

```bash
npx skills add vinpogo/vue-utils --skill vuebugger
```

Or copy [`skills/vuebugger/SKILL.md`](../../skills/vuebugger/SKILL.md) into your agent's skills folder (e.g. `.claude/skills/vuebugger/SKILL.md`).

| Option           | Default              | Description                              |
| ---------------- | -------------------- | ---------------------------------------- |
| `path`           | `/__vuebugger/state` | Endpoint path                            |
| `refreshTimeout` | `1000`               | Longest wait for a tab to reply (ms)     |
| `historySize`    | `50`                 | Changes kept per entry                   |
| `allowRemote`    | `false`              | Also answer requests from other machines |

The plugin only runs on `vite serve` and only answers requests from the local machine, even with `vite --host`, unless `allowRemote` is set.

## Production usage

`debug()` is active only when `import.meta.env.DEV` is `true`, so in production builds it does nothing. Define `__ENABLE_VUEBUGGER__` to decide yourself, which also leaves vuebugger's code out of builds where it is `false`:

```ts
export default defineConfig(({ command }) => ({
  define: {
    // `true` keeps it active in production builds (e.g. staging),
    // `false` turns it off in development too
    __ENABLE_VUEBUGGER__: command === 'serve',
  },
}))
```
