import Icon from '../../components/Icon'
import { useDismiss } from '../../lib/useDismiss'
import { useState, type ReactNode } from 'react'
import './radar-flip-card.css'

type Illustration = 'format' | 'topic' | 'time' | 'analysis' | 'experiment' | 'alert' | 'signal'
type Props = { title: string; children: ReactNode; tone?: string; illustration?: Illustration }

function illustrationFor(title: string): Illustration {
  const text = title.toLocaleLowerCase('es')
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
    <circle cx="33" cy="32" r="28" fill="currentColor" fillOpacity=".08" stroke="none" />
    <circle cx="50" cy="13" r="3" fill="currentColor" fillOpacity=".22" stroke="none" />
    <circle cx="12" cy="45" r="2.5" fill="currentColor" fillOpacity=".22" stroke="none" />
    <path d="M9 17h5M11.5 14.5v5M49 51h5M51.5 48.5v5" strokeOpacity=".45" strokeWidth="1.5" />
    {kind === 'format' && <><rect x="14" y="12" width="32" height="40" rx="5" /><path d="M27 23v18l13-9-13-9Z" /><path d="M50 20v24" /></>}
    {kind === 'topic' && <><path d="M19 13h26a3 3 0 0 1 3 3v36L32 42 16 52V16a3 3 0 0 1 3-3Z" /><path d="M24 25h16M24 31h12" /></>}
    {kind === 'time' && <><circle cx="32" cy="32" r="21" /><path d="M32 20v13l9 6M32 11v3M53 32h-3M11 32h3M32 50v3" /></>}
    {kind === 'analysis' && <><rect x="12" y="13" width="40" height="38" rx="6" /><path d="M21 42V31M31 42V23M41 42V27M19 19h9" /></>}
    {kind === 'experiment' && <><path d="M26 12h12M29 12v15L18 46a4 4 0 0 0 4 6h20a4 4 0 0 0 4-6L35 27V12M23 39h18" /><circle cx="31" cy="34" r="1" /></>}
    {kind === 'alert' && <><path d="M29 15a3.5 3.5 0 0 1 6 0l19 31a3.5 3.5 0 0 1-3 5H13a3.5 3.5 0 0 1-3-5l19-31ZM32 26v11M32 44h.1" /></>}
    {kind === 'signal' && <><circle cx="32" cy="32" r="21" /><circle cx="32" cy="32" r="13" /><circle cx="32" cy="32" r="4" /><path d="m32 32 15-15M41 17h6v6" /></>}
  </svg></span>
}

export default function RadarFlipCard({ title, children, tone, illustration }: Props) {
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const open = hovered || pinned
  const panel = useDismiss<HTMLButtonElement>(open, () => { setHovered(false); setPinned(false) })
  return <button ref={panel} type="button" className={`radar-flip ${tone ? `radar-flip--${tone}` : ''} ${open ? 'is-open' : ''}`} aria-expanded={open} onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true) }} onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHovered(false) }} onClick={() => setPinned((value) => !value)}>
    <span className="radar-flip__inner">
      <span className="radar-flip__face radar-flip__front" aria-hidden={open}><span className="radar-flip__accent" /><span className="radar-flip__heading"><span className="radar-flip__title">{title}</span><CardIllustration kind={illustration ?? illustrationFor(title)} /></span><span className="radar-flip__hint">Ver información <span aria-hidden="true"><Icon name="arrow"/></span></span></span>
      <span className="radar-flip__face radar-flip__back" aria-hidden={!open}><span className="radar-flip__back-title">{title}</span><span className="radar-flip__content">{children}</span><span className="radar-flip__hint">Pulsa para fijar o cerrar</span></span>
    </span>
  </button>
}
