import type { Placement } from '@floating-ui/vue'
import type { DirectiveBinding } from 'vue'

import {
  onMouseout,
  onMouseover,
  onPointerup,
} from './listeners'
import { getOption } from './options'
import {
  deleteContent,
  forceClearHoveredElement,
  generateKey,
  setContent,
} from './state'
import type {
  Content,
  Modifier,
  TooltipDirective,
  Value,
} from './types'
import { ensureKey } from './utils'

const toContent = (value: Value): Content => {
  if (value == null) return { text: value }
  if (typeof value === 'string') return { text: value }
  const { placement: _, ...rest } = value
  return rest
}
const extractPlacement = (
  binding: DirectiveBinding<Value, Modifier, Placement>,
) => {
  const { value, arg } = binding

  if (
    value &&
    typeof value !== 'string' &&
    'placement' in value &&
    value.placement != null
  ) {
    return value.placement
  }
  if (!arg) return getOption('defaultPlacement')
  return arg
}

const truncationDirection = (
  modifiers: Partial<Record<Modifier, boolean | undefined>>,
) => {
  if (modifiers.none) return 'none'
  if (modifiers.both) return 'both'
  if (modifiers.x && modifiers.y) return 'both'
  if (modifiers.x) return 'x'
  if (modifiers.y) return 'y'
  return getOption('defaultTruncateDetection')
}

export const vueltipDirective = {
  updated: (el, binding) => {
    ensureKey(el, (key) => {
      el.setAttribute(
        getOption('placementAttribute'),
        extractPlacement(binding),
      )
      el.setAttribute(
        getOption('truncateAttribute'),
        truncationDirection(binding.modifiers ?? {}),
      )

      setContent(key, toContent(binding.value))
    })
  },
  created: (el, binding) => {
    const key = generateKey()
    setContent(key, toContent(binding.value))
    el.setAttribute(getOption('keyAttribute'), key)

    el.setAttribute(
      getOption('placementAttribute'),
      extractPlacement(binding),
    )
    el.setAttribute(
      getOption('truncateAttribute'),
      truncationDirection(binding.modifiers ?? {}),
    )

    el.addEventListener('mouseenter', onMouseover)
    el.addEventListener('focus', onMouseover)
    el.addEventListener('mouseleave', onMouseout)
    el.addEventListener('blur', onMouseout)
    el.addEventListener('pointerup', onPointerup)
  },
  // Vue passes `null` when it unmounts an element it never finished mounting, e.g. after a patch that threw
  beforeUnmount: (el: HTMLElement | null) => {
    if (!el) return

    ensureKey(el, (key) => deleteContent(key))

    forceClearHoveredElement(el)

    el.removeEventListener('mouseenter', onMouseover)
    el.removeEventListener('focus', onMouseover)
    el.removeEventListener('mouseleave', onMouseout)
    el.removeEventListener('blur', onMouseout)
    el.removeEventListener('pointerup', onPointerup)
  },
} satisfies TooltipDirective
