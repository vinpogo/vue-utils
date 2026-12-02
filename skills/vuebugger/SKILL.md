---
name: vuebugger
description: Inspect the live runtime state of a running Vue app by registering the refs you suspect with vuebugger's `debug()` and reading them from the Vite dev server. Use when debugging Vue state, composable behaviour, or "why does the UI show X" questions in a project that uses @vingy/vuebugger, instead of guessing from source code.
---

# Vuebugger: read live Vue state

Projects using `@vingy/vuebugger` register reactive state with `debug('groupId', { ...state })`. With the `vuebuggerAgent()` Vite plugin enabled, the dev server serves the current state of every open browser tab as JSON, plus a short history of each entry's changes on request.

Only registered state is visible. The intended use is targeted: while investigating an issue, register the few refs it hinges on, at the place they live, rather than whole stores or caches.

## Prerequisites

- `vite.config.*` includes `vuebuggerAgent()` from `@vingy/vuebugger/vite`, and the app uses the vuebugger Vue plugin (`app.use(Vuebugger)`).
- The dev server is running **and the app is open in a browser**. State lives in the browser, so no open tab means no state.
- Dev mode only. Production builds don't have the endpoint.

If the plugin or `app.use(Vuebugger)` is missing, don't add it silently: it changes the project setup and needs a dev server restart. Ask the user, or debug without vuebugger.

## Find the endpoint

The dev server prints it on startup:

```
➜  Vuebugger: http://localhost:5173/__vuebugger/state
```

The port isn't always 5173, because Vite picks the next free port. Take the URL from the dev server output if you can see it, otherwise probe:

```bash
for p in 5173 5174 5175; do curl -s -o /dev/null -w "$p %{http_code} %{content_type}\n" http://localhost:$p/__vuebugger/state; done
```

The endpoint answers with `application/json`. A custom path may be set via `vuebuggerAgent({ path })`. The endpoint is always on the Vite dev server, even when the app itself is opened through another URL.

## Query

```bash
# group names per tab, a cheap overview
curl -s http://localhost:5173/__vuebugger/state | jq '.tabs[] | {url, groups: (.groups | keys)}'

# everything, from every open tab
curl -s http://localhost:5173/__vuebugger/state

# entries whose uid or group contains a term (case-sensitive)
curl -s 'http://localhost:5173/__vuebugger/state?filter=useCart'

# one group (all instances of a composable) or one exact uid
curl -s http://localhost:5173/__vuebugger/state/useCart
curl -s http://localhost:5173/__vuebugger/state/CartView/useCart-k3j9x2a

# add each entry's last 10 changes, or the changes at or after a time (ms since epoch)
curl -s 'http://localhost:5173/__vuebugger/state/useCart?history=10'
curl -s 'http://localhost:5173/__vuebugger/state/useCart?since=1764670000000'
```

An unknown id returns `404` with an `error` message, and a malformed id or a `history`/`since` that isn't a non-negative integer `400`. Prefer group ids over uids: the random part of a uid changes whenever the code re-runs (remount, hot reload).

## Response shape

```json
{
  "tabs": [
    {
      "url": "http://localhost:5173/cart",
      "capturedAt": 1764670012345,
      "fresh": true,
      "groups": {
        "useCart": {
          "CartView/useCart-k3j9x2a": {
            "componentName": "CartView",
            "state": { "items": [], "total": 0 },
            "history": [
              {
                "at": 1764670001000,
                "state": { "items": [1], "total": 5 }
              },
              {
                "at": 1764670012345,
                "state": { "items": [], "total": 0 }
              }
            ]
          }
        }
      }
    }
  ]
}
```

- `groups` keys are the first argument passed to `debug()`. Each uid is one instance: `<Component>/<groupId>-<random>`, with `No component` as the prefix for calls made outside a component.
- `state` is a serialized snapshot. Refs and computed values are unwrapped, `Map`s become objects, `Set`s arrays and `Date`s ISO strings. Some values are replaced with placeholders:
  - functions become `"[Function name]"`
  - DOM nodes become `"<tag#id.class>"`
  - component instances become `"[Component Name]"`
  - cycles become `"[Circular]"`
  - objects and arrays nested 6 levels below `state` (e.g. `state.a.b.c.d.e.f`) become `"[…]"`; primitives are never cut
  - long strings are truncated with `…`
- Keys whose value is `undefined` are left out.
- Each request asks the tabs for fresh state and answers once they've all replied. `capturedAt` is when the tab last sent its full state; with `fresh: true` that is for this request. `fresh: false` means the tab didn't reply in time (by default 1s, e.g. its main thread was busy), so its state may be outdated: query again.
- `history` (only with `?history` or `?since`) lists the entry's recorded states, oldest first. Without `since`, the last record is the current state. With `since`, only records captured at or after that time are listed, so the list is empty if the entry didn't change; `state` is always the current value.
- Changes are recorded at most every 100ms, so faster ones collapse into the latest. Only the last 50 records per entry are kept (`vuebuggerAgent({ historySize })`) and older ones are dropped silently, so keep a reproduced interaction short or query in between.
- Tabs are told apart only by `url`. When you drive a browser yourself, mark your page with a unique query param and select it by that (client-side navigation can drop the param, so re-check). If several of the user's tabs match and you can't tell which one they mean, ask them.

## Debugging workflow

1. **Form a hypothesis** from the symptom and the source: which value would explain it, and where it lives (a composable, a store, a component).
2. **Check what's already registered** (the group overview above). Use an existing group if it covers the suspect. If the bug is visible in the user's tab right now, read everything relevant first: the next step usually resets it.
3. **Register the suspect** where it lives, if it isn't covered:

   ```ts
   import { debug } from '@vingy/vuebugger'

   debug('useCart', { items, total, isCheckoutAllowed })
   ```

   - Pass refs or computed values, never their current values: `{ total: total.value }` or `{ total: cartStore.total }` freezes the value at the time of the call. For a Pinia store use `storeToRefs(store)` or `computed(() => store.total)`.
   - A plain function shows up as `"[Function name]"`, not as its result. To expose a value that has no ref, use an accessor: `{ get total() { return cart.total } }`.
   - Register only what the hypothesis is about, not whole stores, caches or editor instances: large objects bury the signal and get cut at 6 levels. To shrink something large, register a `computed` summary, e.g. `computed(() => items.value.length)`.
   - Non-reactive state (e.g. a plain `Map` in a closure) can be registered as the object itself: it is serialized afresh on every request, but its changes aren't recorded in between, so its `history` only holds the states seen at query time. A `computed` over non-reactive data never recomputes.
   - Called synchronously during setup (a component, a composable it uses, a Pinia setup store), the entry lives as long as that instance or store. Called without an active scope (module top level, event handlers, callbacks, after an `await`), one entry per group id is kept, labelled `No component`, and calling `debug()` again with the same id replaces it.
   - `debug()` returns its state argument unchanged, so it can wrap an existing object.
   - To skip the 100ms limit, pass `{ history: 'every-change' }` as the third argument: the state is recorded each time its watcher runs, so changes made synchronously in the same tick still show up as one record. It serializes the state each time, so use it only for the entry you're watching closely.
   - Adding `debug()` calls is part of the investigation and needs no prior approval, unless the user asked for read-only help. Tell the user which files you touched.

4. **Let the edit land.** Saving the file triggers Vite's hot reload: depending on where the module is imported, it re-runs the affected components or reloads the whole page. Either way the state you were looking at is usually reset.
5. **Reproduce.** Query once for a baseline and note its `capturedAt`, then perform the interaction: drive the browser yourself, or ask the user to do it and tell you when they're done.
6. **Query with `?since=<baseline capturedAt>`** to see the changes recorded during the interaction (the baseline state may be repeated as the first record), and find the value that diverges from what the code should produce. Narrow down by moving or adding `debug()` calls, as you would with breakpoints.
7. **Fix and verify:** after the fix, reproduce again and confirm the value is now right. Then handle the calls you added as described below.

Vuebugger shows what the client believes, not what the server sent. For response bodies, status codes or the order of network events, use the browser's network tools alongside it.

## Keeping or removing `debug()` calls

In production builds `debug()` returns its argument without registering anything, so a call left in costs next to nothing. The call and its arguments still run, so keep them cheap. When the project defines `__ENABLE_VUEBUGGER__` for its builds, vuebugger's internals are also left out of the bundle (see the package README). Check `define` in `vite.config.*`: if `__ENABLE_VUEBUGGER__` can be `true` in a production build, calls left in register state there too.

So leaving calls in is harmless by default, and whether to keep them is the project's choice:

- **Clean up:** remove every call added during the investigation.
- **Keep:** leave the calls in place. Remove only scaffolding that makes no sense outside this investigation (e.g. a throwaway `computed` written for one question), and say what you removed.

Follow the project's convention if it states one (e.g. in `CLAUDE.md` / `AGENTS.md`). Otherwise ask when you report your findings: "I added `debug()` calls in X and Y. Remove them, or keep them for future debugging?" Suggest recording the answer there so later sessions follow it. If you finish without an answer, remove them and say so.

## Troubleshooting

- `{"tabs": []}`: no tab is connected (app not open, `app.use(Vuebugger)` missing, or `__ENABLE_VUEBUGGER__` defined as `false`), or with `?filter`, nothing matched. A tab that is still loading shows up once the app has mounted, so retry for a few seconds before concluding.
- A tab with empty `groups`: connected, but nothing on that page calls `debug()`.
- `403`: the request didn't come from the dev server's machine. Query via `localhost`/`127.0.0.1` on that machine, or the project must opt in with `vuebuggerAgent({ allowRemote: true })`.
- `404` or an HTML page instead of JSON on the endpoint itself: the plugin isn't in `vite.config.*`, the server needs a restart, or the path was customised.
- A group is missing: the composable hasn't run yet (component not mounted), `debug()` was called with `enable: false`, or the edit adding it hasn't reached the page yet (reload).
