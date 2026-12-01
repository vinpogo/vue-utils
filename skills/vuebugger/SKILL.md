---
name: vuebugger
description: Read the live runtime state of a running Vue app (composables, refs, reactive objects registered with vuebugger's `debug()`) from the Vite dev server. Use when debugging Vue state, composable behaviour, or "why does the UI show X" questions in a project that uses @vingy/vuebugger, instead of guessing from source code.
---

# Vuebugger: read live Vue state

Projects using `@vingy/vuebugger` register reactive state with `debug('groupId', { ...state })`. With the `vuebuggerAgent()` Vite plugin enabled, the dev server serves the latest state of every open browser tab as JSON.

## Prerequisites

- `vite.config.*` includes `vuebuggerAgent()` from `@vingy/vuebugger/vite`, and the app uses the vuebugger Vue plugin (`app.use(Vuebugger)`).
- The dev server is running **and the app is open in a browser**. State lives in the browser, so no open tab means no state.
- Dev mode only. Production builds don't have the endpoint.

## Find the endpoint

The dev server prints it on startup:

```
➜  Vuebugger: http://localhost:5173/__vuebugger/state
```

The port isn't always 5173, because Vite picks the next free port. Take the URL from the dev server output, or try the likely ports. A custom path may be set via `vuebuggerAgent({ path })`.

## Query

```bash
# everything, from every open tab
curl -s http://localhost:5173/__vuebugger/state

# entries whose uid or group contains a term (case-sensitive)
curl -s 'http://localhost:5173/__vuebugger/state?filter=useCart'

# one group (all instances of a composable) or one exact uid
curl -s http://localhost:5173/__vuebugger/state/useCart
curl -s http://localhost:5173/__vuebugger/state/CartView/useCart-k3j9x2a
```

An unknown id returns `404` with an `error` message.

## Response shape

```json
{
  "tabs": [
    {
      "url": "http://localhost:5173/cart",
      "groups": {
        "useCart": {
          "CartView/useCart-k3j9x2a": {
            "componentName": "CartView",
            "state": { "items": [], "total": 0 }
          }
        }
      }
    }
  ]
}
```

- `groups` keys are the first argument passed to `debug()`. Each uid is one instance: `<Component>/<groupId>-<random>`.
- `state` is a serialized snapshot. Refs and computed values are unwrapped. Some values are replaced with placeholders:
  - functions become `"[Function name]"`
  - DOM nodes become `"<tag#id.class>"`
  - component instances become `"[Component Name]"`
  - cycles become `"[Circular]"`
  - anything deeper than 6 levels becomes `"[…]"`
  - long strings are truncated with `…`
- Each request asks the tabs for fresh state, so the result is current.

## Debugging workflow

1. Query the relevant group to see the current state.
2. Reproduce the interaction. Ask the user to do it, or drive the browser if you can.
3. Query again and compare, to find which value is wrong and where it diverges from what the code should produce.
4. If the state you need isn't tracked, suggest adding `debug('name', { ...refs })` inside the composable. Don't add it without asking.

## Troubleshooting

- `{"tabs": []}`: no browser tab is connected. Ask the user to open or reload the app.
- `403`: the request didn't come from the dev server's machine. Query via `localhost`/`127.0.0.1` on that machine, or the project must opt in with `vuebuggerAgent({ allowRemote: true })`.
- 404 on the endpoint itself: the plugin isn't in `vite.config.*`, the server needs a restart, or the path was customised.
- A group is missing: the composable hasn't run yet (component not mounted), or `debug()` was called with `enable: false`.
