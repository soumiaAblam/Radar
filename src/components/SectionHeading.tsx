import type { ReactNode } from 'react'
import Icon, { type IconName } from './Icon'

export default function SectionHeading({ icon, title, id, children }: {
  icon: IconName; title: string; id: string; children?: ReactNode
}) {
  return <div className="rr-heading">
    <h2 id={id}><Icon name={icon} size={26}/><span>{title}<b aria-hidden="true">.</b></span></h2>
    {children}
  </div>
}
