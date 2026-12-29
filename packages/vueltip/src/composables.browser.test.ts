import { describe, expect, it } from 'vitest'
import {
  createApp,
  defineComponent,
  h,
  nextTick,
  ref,
} from 'vue'

import { useVueltip } from './composables'
import {
  debouncedHoveredElement,
  hoveredElement,
} from './state'

const TooltipVIf = defineComponent({
  setup() {
    const tooltipEl = ref<HTMLElement | null>(null)
    const { show, tooltipStyles, content } = useVueltip({
      tooltipElement: tooltipEl,
    })
    return () =>
      show.value
        ? h(
            'div',
            { ref: tooltipEl, style: tooltipStyles.value },
            content.value?.text ?? undefined,
          )
        : null
  },
})

const TooltipVShow = defineComponent({
  setup() {
    const tooltipEl = ref<HTMLElement | null>(null)
    const { show, tooltipStyles, content } = useVueltip({
      tooltipElement: tooltipEl,
    })
    return () =>
      h(
        'div',
        {
          ref: tooltipEl,
          style: {
            ...tooltipStyles.value,
            display: show.value ? '' : 'none',
          },
        },
        content.value?.text ?? undefined,
      )
  },
})

const mountTooltip = (
  component: ReturnType<typeof defineComponent>,
) => {
  const app = createApp(component)
  const container = document.createElement('div')
  document.body.appendChild(container)
  app.mount(container)
  return {
    container,
    unmount: () => {
      app.unmount()
      container.remove()
    },
  }
}

describe('useVueltip listener lifecycle', () => {
  it('v-show: attaches mouseenter/mouseleave listeners when show becomes true', async () => {
    debouncedHoveredElement.value = undefined
    hoveredElement.value = undefined

    const { container, unmount } =
      mountTooltip(TooltipVShow)
    await nextTick()

    const refEl = document.createElement('div')
    debouncedHoveredElement.value = refEl
    await nextTick()

    const el = container.firstElementChild as HTMLElement
    el.dispatchEvent(new MouseEvent('mouseenter'))
    expect(hoveredElement.value).toBe(refEl)

    el.dispatchEvent(new MouseEvent('mouseleave'))
    expect(hoveredElement.value).toBeUndefined()

    debouncedHoveredElement.value = undefined
    unmount()
  })

  it('v-if: attaches listeners when element enters the DOM', async () => {
    debouncedHoveredElement.value = undefined
    hoveredElement.value = undefined

    const { container, unmount } = mountTooltip(TooltipVIf)
    await nextTick()
    expect(container.firstElementChild).toBeNull()

    const refEl = document.createElement('div')
    debouncedHoveredElement.value = refEl
    await nextTick()

    const el = container.firstElementChild as HTMLElement
    expect(el).not.toBeNull()

    el.dispatchEvent(new MouseEvent('mouseenter'))
    expect(hoveredElement.value).toBe(refEl)

    el.dispatchEvent(new MouseEvent('mouseleave'))
    expect(hoveredElement.value).toBeUndefined()

    debouncedHoveredElement.value = undefined
    unmount()
  })

  it('v-if: removes listeners when element leaves the DOM (show=false)', async () => {
    debouncedHoveredElement.value = undefined
    hoveredElement.value = undefined

    const { container, unmount } = mountTooltip(TooltipVIf)

    const refEl = document.createElement('div')
    debouncedHoveredElement.value = refEl
    await nextTick()

    const el = container.firstElementChild as HTMLElement
    const removedTypes: string[] = []
    el.removeEventListener = (type: string) => {
      removedTypes.push(type)
    }

    debouncedHoveredElement.value = undefined
    await nextTick()

    expect(removedTypes).toContain('mouseenter')
    expect(removedTypes).toContain('mouseleave')

    unmount()
  })

  it('v-show: removes listeners on component unmount', async () => {
    debouncedHoveredElement.value = undefined
    hoveredElement.value = undefined

    const { container, unmount } =
      mountTooltip(TooltipVShow)
    await nextTick()

    const refEl = document.createElement('div')
    debouncedHoveredElement.value = refEl
    await nextTick()

    const el = container.firstElementChild as HTMLElement
    const removedTypes: string[] = []
    el.removeEventListener = (type: string) => {
      removedTypes.push(type)
    }

    unmount()

    expect(removedTypes).toContain('mouseenter')
    expect(removedTypes).toContain('mouseleave')

    debouncedHoveredElement.value = undefined
  })
})

describe('useVueltip outside tap', () => {
  const pointerdown = (pointerType: string) =>
    new PointerEvent('pointerdown', {
      pointerType,
      bubbles: true,
    })

  const showFor = async () => {
    const { container, unmount } = mountTooltip(TooltipVIf)
    const refEl = document.createElement('div')
    const outside = document.createElement('div')
    document.body.append(refEl, outside)
    hoveredElement.value = refEl
    debouncedHoveredElement.value = refEl
    await nextTick()

    return {
      refEl,
      outside,
      tooltipEl: container.firstElementChild as HTMLElement,
      teardown: () => {
        hoveredElement.value = undefined
        debouncedHoveredElement.value = undefined
        unmount()
        refEl.remove()
        outside.remove()
      },
    }
  }

  it('hides on a touch tap outside the trigger and the tooltip', async () => {
    const { outside, teardown } = await showFor()

    outside.dispatchEvent(pointerdown('touch'))

    expect(hoveredElement.value).toBeUndefined()

    teardown()
  })

  it('hides even when the tapped element stops propagation', async () => {
    const { outside, teardown } = await showFor()
    const stop = (event: Event) => event.stopPropagation()
    outside.addEventListener('pointerdown', stop)

    outside.dispatchEvent(pointerdown('touch'))

    expect(hoveredElement.value).toBeUndefined()

    outside.removeEventListener('pointerdown', stop)
    teardown()
  })

  it('stays open on a tap inside the trigger', async () => {
    const { refEl, teardown } = await showFor()
    const child = document.createElement('span')
    refEl.appendChild(child)

    child.dispatchEvent(pointerdown('touch'))

    expect(hoveredElement.value).toBe(refEl)

    teardown()
  })

  it('stays open on a tap inside the tooltip', async () => {
    const { refEl, tooltipEl, teardown } = await showFor()

    tooltipEl.dispatchEvent(pointerdown('touch'))

    expect(hoveredElement.value).toBe(refEl)

    teardown()
  })

  it('ignores the mouse, which hides on leave', async () => {
    const { refEl, outside, teardown } = await showFor()

    outside.dispatchEvent(pointerdown('mouse'))

    expect(hoveredElement.value).toBe(refEl)

    teardown()
  })

  it('stops listening once the tooltip is hidden', async () => {
    const { refEl, outside, teardown } = await showFor()

    debouncedHoveredElement.value = undefined
    await nextTick()
    outside.dispatchEvent(pointerdown('touch'))

    expect(hoveredElement.value).toBe(refEl)

    teardown()
  })
})

describe('useVueltip aria-describedby', () => {
  it('links the reference to the tooltip while shown', async () => {
    debouncedHoveredElement.value = undefined
    const { container, unmount } = mountTooltip(TooltipVIf)

    const refEl = document.createElement('div')
    debouncedHoveredElement.value = refEl
    await nextTick()

    const el = container.firstElementChild as HTMLElement
    expect(el.id).not.toBe('')
    expect(refEl.getAttribute('aria-describedby')).toBe(
      el.id,
    )

    debouncedHoveredElement.value = undefined
    await nextTick()
    expect(refEl.hasAttribute('aria-describedby')).toBe(
      false,
    )

    unmount()
  })

  it('keeps existing aria-describedby tokens', async () => {
    debouncedHoveredElement.value = undefined
    const { container, unmount } =
      mountTooltip(TooltipVShow)

    const refEl = document.createElement('div')
    refEl.setAttribute('aria-describedby', 'hint')
    debouncedHoveredElement.value = refEl
    await nextTick()

    const el = container.firstElementChild as HTMLElement
    expect(refEl.getAttribute('aria-describedby')).toBe(
      `hint ${el.id}`,
    )

    debouncedHoveredElement.value = undefined
    await nextTick()
    expect(refEl.getAttribute('aria-describedby')).toBe(
      'hint',
    )

    unmount()
  })

  it('moves the link when the reference changes', async () => {
    debouncedHoveredElement.value = undefined
    const { container, unmount } =
      mountTooltip(TooltipVShow)

    const a = document.createElement('div')
    const b = document.createElement('div')
    debouncedHoveredElement.value = a
    await nextTick()
    debouncedHoveredElement.value = b
    await nextTick()

    const el = container.firstElementChild as HTMLElement
    expect(a.hasAttribute('aria-describedby')).toBe(false)
    expect(b.getAttribute('aria-describedby')).toBe(el.id)

    debouncedHoveredElement.value = undefined
    unmount()
  })
})
