import { useState, type ReactNode } from 'react'
import { useDismiss } from '../lib/useDismiss'

// Reserva el cierre exterior para menús que se superponen al contenido.
export default function FloatingMenu({ children, className }: { children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss<HTMLDetailsElement>(open, () => setOpen(false))
  return <details ref={ref} className={className} open={open} onClick={event => {
    if (!(event.target instanceof Element) || !event.target.closest('summary')) return
    event.preventDefault()
    setOpen(value => !value)
  }}>
    {children}
  </details>
}
