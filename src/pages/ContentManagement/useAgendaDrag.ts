import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { ContentItem } from '../../lib/contentManagement'

type Gesture = { id:string; phase:'ready' | 'moving' }

export function useAgendaDrag(begin:(item:ContentItem, date:string) => void) {
  const [gesture, setGesture] = useState<Gesture | null>(null)
  const cleanup = useRef<() => void>(() => {})
  useEffect(() => () => cleanup.current(), [])

  function press(event:PointerEvent<HTMLElement>, item:ContentItem) {
    if (!event.currentTarget.draggable || !event.isPrimary || event.button !== 0 ||
        (event.target as Element).closest('button')) return
    cleanup.current()
    const {pointerId,clientX,clientY} = event
    const touch = event.pointerType === 'touch'
    const source = event.currentTarget
    const controller = new AbortController()
    const {signal} = controller
    let moving = false
    let ready = false
    let target:HTMLElement | null = null
    let frame = 0
    let x = clientX, y = clientY

    function arm() {
      ready = true
      setGesture({id:item.id,phase:'ready'})
    }
    const timer = touch ? window.setTimeout(arm,300) : undefined
    if (!touch) arm()

    function stop() {
      cleanup.current()
      setGesture(null)
    }
    cleanup.current = () => {
      controller.abort()
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      target?.classList.remove('cm-day--drop')
      cleanup.current = () => {}
    }
    window.addEventListener('blur',stop,{signal})
    window.addEventListener('keydown',e => { if (e.key === 'Escape') stop() },{signal})
    if (!touch) {
      // Native dragging cancels the pointer before dragend.
      source.addEventListener('dragstart',() => {
        moving = true
        setGesture({id:item.id,phase:'moving'})
      },{signal})
      source.addEventListener('dragend',stop,{signal})
      window.addEventListener('pointerup',e => { if (e.pointerId === pointerId) stop() },{signal})
      window.addEventListener('pointercancel',() => { if (!moving) stop() },{signal})
      return
    }

    // Keep normal scrolling until a long press. Track the day under the finger afterwards.
    function track() {
      const day = document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-agenda-day]') ?? null
      if (target !== day) {
        target?.classList.remove('cm-day--drop')
        target = day
        target?.classList.add('cm-day--drop')
      }
      const calendar = day?.closest('.cm-calendar')
      if (calendar) {
        const bounds = calendar.getBoundingClientRect()
        if (x < bounds.left + 24) calendar.scrollLeft -= 5
        if (x > bounds.right - 24) calendar.scrollLeft += 5
      }
      if (y < 160 || y > window.innerHeight - 60) window.scrollBy({top:y < 160 ? -8 : 8,behavior:'instant'})
      frame = requestAnimationFrame(track)
    }
    source.addEventListener('contextmenu',e => e.preventDefault(),{signal})
    source.addEventListener('dragstart',e => e.preventDefault(),{signal})
    window.addEventListener('touchmove',e => {
      if (e.touches.length !== 1) return stop()
      x = e.touches[0].clientX
      y = e.touches[0].clientY
      if (!ready) {
        if (Math.hypot(x-clientX,y-clientY) > 8) stop()
        return
      }
      if (e.cancelable) e.preventDefault()
      if (!moving && Math.hypot(x-clientX,y-clientY) > 4) {
        moving = true
        setGesture({id:item.id,phase:'moving'})
        track()
      }
    },{passive:false,signal})
    window.addEventListener('touchcancel',stop,{signal})
    window.addEventListener('touchend',e => {
      const point = e.changedTouches[0]
      const date = moving && document.elementFromPoint(point.clientX,point.clientY)?.closest<HTMLElement>('[data-agenda-day]')?.dataset.agendaDay
      stop()
      if (date && source.draggable) begin(item,date)
    },{signal})
  }

  return {gesture,press}
}
