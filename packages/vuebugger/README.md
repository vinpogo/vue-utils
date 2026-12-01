# Vuebugger

Vue devtools provide an easy way to inspect component state. But when having something like a composable, you actually need to catch all the returned values in order for them to show up in the devtools. This is where this package can come in handy.

## Features

- Debug composables and reactive state easily
- Tree-shakable with zero runtime overhead in production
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

  const value = computed(() => initial * multiplier)

  debug('useFoo', { multiplier }) // now visible in devtools

  return { value, inc, dec }
}
```

### Options

`debug()` accepts an optional third argument:

| Option   | Type                        | Default     | Description                                                                                                                      |
| -------- | --------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `enable` | `MaybeRefOrGetter<boolean>` | `undefined` | Only register state when truthy. When reactive, the entry is added and removed from devtools automatically as the value changes. |

See the demo app in [demo/](../../demo/).

## Agent access

Coding agents can't open Vue Devtools. The `vuebuggerAgent()` Vite plugin streams the state tracked with `debug()` from the browser to the dev server and serves it as JSON, so agents (and you, with curl) can read it.

```ts
// vite.config.ts
import { vuebuggerAgent } from '@vingy/vuebugger/vite'

export default defineConfig({
  plugins: [vue(), vuebuggerAgent()],
})
```

The dev server prints the endpoint on startup:

```
➜  Vuebugger: http://localhost:5173/__vuebugger/state
```

| Request                          | Returns                                        |
| -------------------------------- | ---------------------------------------------- |
| `GET /__vuebugger/state`         | All entries from every open tab                |
| `GET /__vuebugger/state?filter=` | Entries whose uid or group contains the term   |
| `GET /__vuebugger/state/<id>`    | One group, or one exact uid (`404` if unknown) |

The response is grouped by tab, then by group, then by uid. Refs are unwrapped. Functions, DOM nodes, cycles and very deep values are replaced with readable placeholders. Every request asks the open tabs for fresh state first.

| Option           | Default              | Description                              |
| ---------------- | -------------------- | ---------------------------------------- |
| `path`           | `/__vuebugger/state` | Endpoint path                            |
| `refreshTimeout` | `150`                | How long to wait for tabs to report (ms) |
| `allowRemote`    | `false`              | Also answer requests from other machines |

The plugin only runs on `vite serve`. It's read-only, answers only requests from the local machine (others get `403`, even with `vite --host`, unless `allowRemote` is set), and relies on Vite injecting a script into `index.html`, so it doesn't apply to setups that render HTML themselves (SSR frameworks).

### Skill

A ready-made skill teaches agents when and how to query the endpoint. Install it into your project:

```bash
npx skills add vinpogo/vue-utils   # or: npx skills add vinpogo/vuebugger
```

Or copy [`skills/vuebugger/SKILL.md`](../../skills/vuebugger/SKILL.md) into your agent's skills folder (e.g. `.claude/skills/vuebugger/SKILL.md`).

## Production usage

By default, Vuebugger is only active when `import.meta.env.DEV` is `true`, so it is automatically disabled and tree-shaken away in production builds with zero runtime overhead.

If you need Vuebugger active in a production build (e.g. for staging environments or opt-in debugging), set `__ENABLE_VUEBUGGER__` in your `vite.config.ts`:

```ts
export default defineConfig({
  define: {
    __ENABLE_VUEBUGGER__: true,
  },
})
```

Setting it to `false` explicitly disables Vuebugger even in development:

```ts
define: {
  __ENABLE_VUEBUGGER__: false,
}
```

When `__ENABLE_VUEBUGGER__` is not defined at all, the original behaviour is preserved — active in dev, inactive in production.

Define `__ENABLE_VUEBUGGER__` explicitly so production builds don't emit the devtools chunk at all. If it is left undefined, the chunk is still emitted but never loaded:

```ts
export default defineConfig(({ command }) => ({
  define: {
    __ENABLE_VUEBUGGER__: command === 'serve',
  },
}))
```
