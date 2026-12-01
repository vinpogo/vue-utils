import { describe, expect, it } from 'vitest'
import {
  createApp,
  defineComponent,
  h,
  onUnmounted,
} from 'vue'

import { vueltipPlugin } from './plugin'
import { hoveredElement } from './state'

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
  it('dismisses with Escape when no component is passed', () => {
    const { app, root } = setup({})
    const el = document.createElement('div')
    document.body.appendChild(el)
    hoveredElement.value = el

    globalThis.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape' }),
    )
    expect(hoveredElement.value).toBeUndefined()

    app.unmount()
    el.remove()
    teardown(root)
  })

  it('removes the Escape listener on app unmount', () => {
    const { app, root } = setup({})
    app.unmount()
    const el = document.createElement('div')
    document.body.appendChild(el)
    hoveredElement.value = el

    globalThis.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape' }),
    )
    expect(hoveredElement.value).toBe(el)

    hoveredElement.value = undefined
    el.remove()
    teardown(root)
  })
})
