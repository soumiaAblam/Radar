import { useLayoutEffect, useRef } from 'react'

type Layer = { node: HTMLElement; dismiss: () => void; trigger: HTMLElement | null }
const layers: Layer[] = []
const focusable = 'button:enabled, a[href], input:enabled, select:enabled, textarea:enabled, summary, [tabindex="0"]'

function outside(event: PointerEvent) {
  const layer = layers.findLast(entry => entry.node.isConnected)
  if (layer && !event.composedPath().includes(layer.node)) layer.dismiss()
}

function keyboard(event: KeyboardEvent) {
  const layer = layers.findLast(entry => entry.node.isConnected)
  if (!layer || event.defaultPrevented || event.isComposing || document.querySelector('dialog[open]')) return
  if (event.key === 'Escape') {
    event.preventDefault()
    layer.dismiss()
    return
  }
  const modal = layers.findLast(entry => entry.node.isConnected && entry.node.role === 'dialog')
  if (event.key !== 'Tab' || !modal) return
  const items = [...modal.node.querySelectorAll<HTMLElement>(focusable)].filter(el => el.getClientRects().length)
  const first = items[0], last = items.at(-1)
  if (!first || !last) return
  if (document.activeElement === (event.shiftKey ? first : last) || !modal.node.contains(document.activeElement)) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
  }
}

function register(layer: Layer) {
  layers.push(layer)
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('keydown', keyboard)
  return () => {
    const index = layers.indexOf(layer)
    if (index >= 0) layers.splice(index, 1)
    if (!layers.length) {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', keyboard)
    }
    if (layer.trigger && (layer.node.contains(document.activeElement) || document.activeElement === document.body)) {
      layer.trigger.focus({ preventScroll: true })
    }
  }
}

// Solo para capas superpuestas. Los paneles integrados se cierran con sus propios controles.
export function useDismiss<T extends HTMLElement = HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null)
  const callback = useRef(close)
  useLayoutEffect(() => { callback.current = close })
  useLayoutEffect(() => {
    const node = ref.current
    if (!open || !node) return
    const trigger = node instanceof HTMLDetailsElement ? node.querySelector('summary') : document.activeElement instanceof HTMLElement ? document.activeElement : null
    const unregister = register({ node, trigger, dismiss: () => callback.current() })
    if (node.role === 'dialog' && !node.contains(trigger)) node.querySelector<HTMLElement>(focusable)?.focus()
    return unregister
  }, [open])
  return ref
}
