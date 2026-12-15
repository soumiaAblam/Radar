import type { ReactNode } from 'react'
import { useDismiss } from '../lib/useDismiss'

export default function Modal({ children, className, title, onDismiss }: {
  children: ReactNode; className: string; title: string; onDismiss: () => void
}) {
  const ref = useDismiss(true, onDismiss)
  return <section ref={ref} role="dialog" className={className} aria-modal="true" aria-labelledby={title}>{children}</section>
}
