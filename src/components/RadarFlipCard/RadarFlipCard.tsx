import { ReadingMode } from './reading'
import Icon from '../../components/Icon'
import { useDismiss } from '../../lib/useDismiss'
import { useContext, useState, type ReactNode } from 'react'
import './radar-flip-card.css'

type Illustration = 'format' | 'topic' | 'time' | 'analysis' | 'experiment' | 'alert' | 'signal' | 'interaction' | 'reach'
type Props = { value?:string; label?:string; title: string; children: ReactNode; tone?: string; illustration?: Illustration }

function illustrationFor(title: string): Illustration {
  const text = title.toLocaleLowerCase('es')
  if (/engagement|interacci|comentari|me gusta|participaci/.test(text)) return 'interaction'
  if (/alcance|visualizaci|visitas|impresiones/.test(text)) return 'reach'
  if (/horario|hora|momento|día|frecuencia/.test(text)) return 'time'
  if (/formato|reel|carrusel|vídeo|video|publicaci[oó]n/.test(text)) return 'format'
  if (/tema|contenido|guardar|guardado/.test(text)) return 'topic'
  if (/alerta|riesgo|atención/.test(text)) return 'alert'
  if (/análisis|resumen|datos/.test(text)) return 'analysis'
  if (/prueba|experimento/.test(text)) return 'experiment'
  return 'signal'
}

function CardIllustration({ kind }: { kind: Illustration }) {
  return <span className="radar-flip__illustration" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'format' && <>
      <rect x="6" y="12" width="48" height="38" rx="7" fill="var(--wash)"/>
      <path d="M25 22v18l15-9Z" fill="currentColor"/><path d="M59 20v24"/>
    </>}
    {kind === 'topic' && <><path d="M14 13a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v43L32 44 14 56Z" fill="var(--wash)"/><path d="M23 21h18m-18 8h13"/></>}
    {kind === 'time' && <><circle cx="32" cy="32" r="25" fill="var(--wash)"/><path d="M32 17v16l12 6" strokeWidth="3.5"/></>}
    {kind === 'analysis' && <>
      <rect x="6" y="10" width="52" height="44" rx="7" fill="var(--wash)"/>
      <g strokeWidth="6"><path d="M19 43V32"/><path d="M32 43V21" stroke="#df3980"/><path d="M45 43V27" stroke="#149979"/></g>
    </>}
    {kind === 'experiment' && <>
      <path d="M21 7h22M25 7v18L10 50q-3 7 5 7h34q8 0 5-7L39 25V7" fill="var(--wash)"/>
      <path d="M22 39h20l7 13H15Z" fill="currentColor" stroke="none"/><circle cx="32" cy="32" r="2" fill="currentColor"/>
    </>}
    {kind === 'alert' && <><path d="M28 11q4-7 8 0l22 38q3 6-4 6H10q-7 0-4-6Z" fill="var(--wash)"/><path d="M32 25v12m0 9h.1" strokeWidth="4"/></>}
    {kind === 'signal' && <><circle cx="32" cy="32" r="25" fill="var(--wash)"/><circle cx="32" cy="32" r="15"/><circle cx="32" cy="32" r="4" fill="currentColor"/><path d="m32 32 23-23M45 9h10v10"/></>}
    {kind === 'interaction' && <><path d="M32 55C-16 25 14-6 32 18 50-6 80 25 32 55Z" fill="var(--wash)"/><path d="M4 33h17l6-10 8 18 5-10h20"/></>}
    {kind === 'reach' && <><path d="M4 32Q32-7 60 32 32 71 4 32Z" fill="var(--wash)"/><circle cx="32" cy="32" r="10" fill="currentColor"/></>}
  </svg></span>
}

export default function RadarFlipCard({ title, children, tone, illustration, value, label }: Props) {
  const reading = useContext(ReadingMode)
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const kind = illustration ?? illustrationFor(title)
  const open = hovered || pinned
  const panel = useDismiss<HTMLButtonElement>(!reading && open, () => { setHovered(false); setPinned(false) })
  if (reading) return <article className="radar-flip radar-reading" data-kind={kind}>
    <CardIllustration kind={kind}/>
    <div><strong className="radar-flip__title">{title}</strong>
      <div className="radar-flip__content">{children}</div>
    </div>
  </article>
  return <button data-kind={kind} ref={panel} type="button" className={`radar-flip ${tone ? `radar-flip--${tone}` : ''} ${open ? 'is-open' : ''}`} aria-expanded={open} onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true) }} onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHovered(false) }} onClick={() => { if (pinned) setHovered(false); setPinned(!pinned) }}>
    <span className="radar-flip__inner">
      <span className="radar-flip__face radar-flip__front" aria-hidden={open}><span className="radar-flip__accent" /><span className="radar-flip__heading"><span className="radar-flip__title">{title}</span><CardIllustration kind={kind} /></span>
        {value && <span className="radar-measure"><b>{value}</b>{label}</span>}
        <span className="radar-flip__hint">Ver información <span aria-hidden="true"><Icon name="arrow"/></span></span></span>
      <span className="radar-flip__face radar-flip__back" aria-hidden={!open}><span className="radar-flip__back-title">{title}</span><span className="radar-flip__content">{children}</span><span className="radar-flip__hint">{pinned ? 'Pulsa para cerrar' : 'Pulsa para fijar'}</span></span>
    </span>
  </button>
}
