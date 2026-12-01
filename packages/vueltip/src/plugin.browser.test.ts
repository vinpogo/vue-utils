import { describe, expect, it } from 'vitest'
import {
  createApp,
  defineComponent,
  h,
  onUnmounted,
} from 'vue'

import { vueltipPlugin } from './plugin'

const CONTAINER_ID = '__vueltip_root__'

const setup = (
  options?: Parameters<typeof vueltipPlugin.install>[1],
) => {
  const root = document.createElement('div')
  document.body.appendChild(root)
  const app = createApp({ render: () => null })
  app.use(vueltipPlugin, options)
  app.mount(root)
  return { app, root }
}

const teardown = (root: HTMLElement) => {
  root.remove()
  document.getElementById(CONTAINER_ID)?.remove()
}

describe('vueltipPlugin', () => {
  it('renders the tooltip component into its own container', () => {
    const Tooltip = defineComponent(
      () => () => h('div', { class: 'my-tooltip' }),
    )
    const { app, root } = setup({ component: Tooltip })

    const container = document.getElementById(CONTAINER_ID)
    expect(
      container?.querySelector('.my-tooltip'),
    ).not.toBeNull()

    app.unmount()
    teardown(root)
  })

  it('unmounts the tooltip component and removes its container on app unmount', () => {
    let unmounted = false
    const Tooltip = defineComponent(() => {
      onUnmounted(() => (unmounted = true))
      return () => h('div')
    })
    const { app, root } = setup({ component: Tooltip })

    app.unmount()

    expect(unmounted).toBe(true)
    expect(document.getElementById(CONTAINER_ID)).toBeNull()

    teardown(root)
  })

  it('installs without options', () => {
    const { app, root } = setup()

    expect(document.getElementById(CONTAINER_ID)).toBeNull()

    app.unmount()
    teardown(root)
  })
})
