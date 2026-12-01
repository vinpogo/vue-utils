declare const __ENABLE_VUEBUGGER__: boolean | undefined

interface ImportMetaEnv {
  readonly DEV?: boolean
}

interface ImportMeta {
  readonly env?: ImportMetaEnv
}

// eslint-disable-next-line no-var
declare var __VUEBUGGER_HOOK__:
  | import('./protocol').VuebuggerHook
  | undefined
