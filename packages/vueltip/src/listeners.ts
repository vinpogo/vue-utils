import type { Placement } from '@floating-ui/vue'

import { getOption } from './options'
import {
  getContent,
  hoveredElement,
  tooltipKey,
  tooltipPlacement,
} from './state'
import {
  elementContainsText,
  ensureKey,
  isHtmlElement,
  isTruncated,
} from './utils'

const ensureEventTarget =
  (fn: (target: HTMLElement) => void) =>
  (event: MouseEvent | FocusEvent) => {
    const { target } = event
    if (!target || !isHtmlElement(target)) {
      return
    }
    fn(target)
  }

const show = (target: HTMLElement) =>
  ensureKey(target, (key) => {
    const content = getContent(key)
    if (!content) {
      return
    }
    const { text } = content

    if (
      !text ||
      (elementContainsText(target, text) &&
        !isTruncated(target))
    ) {
      return
    }

    const placement = target.getAttribute(
      getOption('placementAttribute'),
    ) as Placement

    tooltipKey.value = key
    hoveredElement.value = target
    tooltipPlacement.value = placement
  })

export const onMouseover = ensureEventTarget(show)

// Touch and pen taps: browsers only synthesize mouse events for some
// elements (iOS skips non-clickable ones), so a tap is handled directly.
export const onPointerup = (event: PointerEvent) => {
  if (event.pointerType === 'mouse') return
  // pointerup bubbles, so the target may be a child of the trigger.
  const { currentTarget } = event
  if (!currentTarget || !isHtmlElement(currentTarget)) {
    return
  }
  show(currentTarget)
}

export const onMouseout = ensureEventTarget((target) => {
  if (target !== hoveredElement.value) {
    return
  }

  hoveredElement.value = undefined
})
