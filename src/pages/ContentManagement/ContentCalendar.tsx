import './planning.css'
import { useAgendaDrag } from './useAgendaDrag'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'
import { useLayoutEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { dayKey, editorialWarnings, statusNames, type ContentItem, type EditorialSettings } from '../../lib/contentManagement'
import { dayInTimeZone } from '../../lib/editorialAgenda'
import { useRadarClock } from '../../lib/radarWorkspace'

type Props = { initialItem?:ContentItem | null; items: ContentItem[]; settings: EditorialSettings; busy: boolean; available: boolean; eventName: (id: string | null) => string; onDetail: (item: ContentItem) => void; onSchedule: (item: ContentItem, date: string, time: string) => Promise<boolean> }
type Placement = { item: ContentItem; date: string; time: string }
const dragType = 'application/x-radar-content-id'

function DragGuide() {
  const guide = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => {
    const svg = guide.current!
    const agenda = svg.closest('.cm-agenda')!
    const card = agenda.querySelector<HTMLElement>('[data-ready]')
    const calendar = agenda.querySelector<HTMLElement>('.cm-calendar')
    if (!card || !calendar) return

    // Position outside the scrollable library so the curve can reach the calendar.
    const position = () => {
      const area = svg.getBoundingClientRect()
      const box = card.getBoundingClientRect()
      const grid = calendar.getBoundingClientRect()
      const stacked = grid.bottom <= box.top
      const x = stacked ? box.right - area.left - 76 : box.left - area.left + 82
      const below = box.bottom + 78 < Math.min(area.bottom, window.innerHeight)
      const y = (stacked || !below ? box.top - 10 : box.bottom + 10) - area.top
      const rise = Math.max(100, Math.min(box.top - grid.bottom + 18, box.top - 64))
      const curve = stacked ? `M0 0 C60 -30 44 ${32-rise} 0 -${rise} l5 25 M0 -${rise} l25 -4`
        : 'M0 0 C-35 60 -109 58 -146 6 l1 28 M-146 6 l28 5'
      const path = svg.querySelector('path')!
      path.setAttribute('d',curve)
      path.setAttribute('transform','translate(' + x + ' ' + y + ') scale(1 ' + (!stacked && !below ? -1 : 1) + ')')
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(agenda)
    observer.observe(card)
    observer.observe(calendar)
    window.addEventListener('scroll',position,true)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll',position,true)
    }
  },[])
  return <svg ref={guide} className="cm-drag-guide" aria-hidden="true">
    <path fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}

export default function ContentCalendar({ initialItem, items, settings, busy, available, eventName, onDetail, onSchedule }: Props) {
  const clock = useRadarClock()
  const today = dayInTimeZone(clock, settings.timezone)
  const [calendarDate, setCalendarDate] = useState(() => new Date(`${today}T12:00:00`))
  const [mode, setMode] = useState<'month' | 'week'>('month')
  const [search, setSearch] = useState('')
  const [dayDetail,setDayDetail] = useState('')
  const [pendingOnly, setPendingOnly] = useState(false)
  const [placement, setPlacement] = useState<Placement | null>(() =>
    initialItem && available && initialItem.status !== 'published'
      ? {item:initialItem, date:initialItem.scheduled_date || today, time:initialItem.scheduled_time?.slice(0,5) || ''}
      : null)
  const [error, setError] = useState('')
  const start = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), mode === 'month' ? 1 : calendarDate.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  const days = Array.from({ length: mode === 'month' ? 42 : 7 }, (_, index) => { const date = new Date(start); date.setDate(date.getDate() + index); return date })
  const itemsOn = (key:string) => items.filter(item => item.scheduled_date === key &&
    (item.status === 'scheduled' || item.status === 'published')).sort((a,b) => (a.scheduled_time || '').localeCompare(b.scheduled_time || ''))
  const scheduled = items.filter(item => item.scheduled_date &&
    (item.status === 'scheduled' || item.status === 'published') &&
    (mode === 'week' ? item.scheduled_date >= dayKey(days[0]) && item.scheduled_date <= dayKey(days[6])
      : item.scheduled_date.slice(0,7) === dayKey(calendarDate).slice(0,7)))
    .sort((a,b) => (a.scheduled_date + (a.scheduled_time || '')).localeCompare(b.scheduled_date + (b.scheduled_time || '')))
  const entries = useMemo(() => items.filter((item) => (!pendingOnly || item.status === 'pending') && `${item.title} ${item.drive_folder_path || ''}`.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es'))).sort((a, b) => a.title.localeCompare(b.title, 'es', { numeric: true })), [items, search, pendingOnly])
  const cancelPlacement = () => { if (!busy && window.confirm('¿Descartar la fecha y la hora sin guardar?')) setPlacement(null) }
  const begin = (item: ContentItem, date: string) => { if (!available || busy || item.status === 'published') return; setError(''); setPlacement({ item, date, time: item.scheduled_time?.slice(0, 5) || '' }) }
  const {gesture,press} = useAgendaDrag(begin)
  const startDrag = (event: DragEvent, item: ContentItem) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData(dragType, item.id); event.dataTransfer.setData('text/plain', item.id) }
  const warnings = placement?.date && placement.time ? editorialWarnings({ ...placement.item, status: 'scheduled', scheduled_date: placement.date, scheduled_time: placement.time }, items, settings) : []
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!placement || busy) return
    if (!placement.date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(placement.time)) { setError('Elige una fecha y una hora válidas.'); return }
    if (placement.date < today) { setError('Elige hoy o una fecha futura para planificar el contenido.'); return }
    if (warnings.length && !window.confirm(`${warnings.join('\n')}\n\n¿Quieres planificarlo igualmente?`)) return
    if (await onSchedule(placement.item, placement.date, placement.time)) {
      setCalendarDate(new Date(placement.date + 'T12:00:00'))
      setPlacement(null)
    }
    else setError('No se pudo guardar la planificación. Comprueba la conexión e inténtalo de nuevo.')
  }
  return <section className="cm-panel cm-agenda" aria-labelledby="cm-agenda-title">
    {gesture?.phase === 'ready' && available && !busy && <DragGuide key={gesture.id}/>}
    <div className="cm-heading"><div><h2 id="cm-agenda-title">Agenda de publicaciones</h2><p className="cm-agenda__month">{mode === 'week' ? new Intl.DateTimeFormat('es-ES',{day:'numeric', month:'short',year:'numeric'}).formatRange(days[0], days[6]) : new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(calendarDate)}</p></div><div className="cm-toolbar"><button type="button" aria-label={mode === 'week' ? 'Semana anterior' : 'Mes anterior'} onClick={() => setCalendarDate(mode === 'week' ? new Date(calendarDate.getFullYear(), calendarDate.getMonth(), calendarDate.getDate() - 7) : new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1))}>←</button><button type="button" onClick={() => setCalendarDate(new Date(`${today}T12:00:00`))}>Hoy</button><button type="button" aria-label={mode === 'week' ? 'Semana siguiente' : 'Mes siguiente'} onClick={() => setCalendarDate(mode === 'week' ? new Date(calendarDate.getFullYear(), calendarDate.getMonth(), calendarDate.getDate() + 7) : new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1))}>→</button><button type="button" aria-pressed={mode === 'week'} onClick={() => setMode('week')}>Semana</button><button type="button" aria-pressed={mode === 'month'} onClick={() => setMode('month')}>Mes</button></div></div>
    <div className="cm-agenda__layout"><div className="cm-agenda__main"><p className="cm-agenda__intro" data-moving={gesture?.phase === 'moving' || undefined}>También puedes pulsar «Elegir fecha» para planificar sin arrastrar.</p><div className="cm-calendar"><div className="cm-calendar__days">{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((label, index) => <span key={index}>{label}</span>)}</div><div className="cm-calendar__grid">{days.map((date) => {
      const key = dayKey(date), dayItems = itemsOn(key)
      return <div key={key} data-agenda-day={key} className={`cm-day ${date.getMonth() !== calendarDate.getMonth() && mode === 'month' ? 'cm-day--muted' : ''} ${key === today ? 'cm-day--today' : ''}`} onDragOver={(event) => { if (event.dataTransfer.types.includes(dragType)) { event.preventDefault(); event.dataTransfer.dropEffect = 'move' } }} onDrop={(event) => { event.preventDefault(); const item = items.find((entry) => entry.id === event.dataTransfer.getData(dragType)); if (item) begin(item, key) }}><strong>{date.getDate()}{key === today && <span className="cm-day__today"> Hoy</span>}</strong>
        {dayItems.length > 0 && <button className="cm-day-count" type="button" onClick={() => setDayDetail(key)} aria-label={date.toLocaleDateString('es-ES',{dateStyle:'long'}) + ' · Ver publicaciones (' + dayItems.length + ')'}>{dayItems.length}</button>}
        {dayItems.map((item) => <button type="button" draggable={available && !busy && item.status !== 'published'} key={item.id} onDragStart={(event) => startDrag(event, item)} data-status={item.status} onClick={() => onDetail(item)} title={`${item.title} · ${eventName(item.event_id)} · ${statusNames[item.status]}`}>{item.scheduled_time?.slice(0, 5)} {item.title}</button>)}</div>
    })}</div></div>
      {scheduled.length > 0 && <details className="cm-agenda-index">
        <summary>Ver en lista · {scheduled.length} {scheduled.length === 1 ? 'publicación' : 'publicaciones'}</summary>
        {scheduled.map(item => <button key={item.id} type="button" onClick={() => onDetail(item)}>
          <time dateTime={item.scheduled_date!}>{item.scheduled_date!.split('-').reverse().slice(0,2).join('/')} · {item.scheduled_time?.slice(0,5) || 'Sin hora'}</time>
          <strong>{item.title}</strong><span>{statusNames[item.status]}</span>
        </button>)}
      </details>}
    </div>
    <aside className="cm-agenda__library" aria-label="Contenidos de la biblioteca"><div className="cm-agenda__library-head"><h3>Biblioteca de contenidos</h3><span>{entries.length} {entries.length === 1 ? 'contenido' : 'contenidos'}</span></div><label htmlFor="cm-agenda-search">Buscar contenido</label><input id="cm-agenda-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Título o carpeta" />
      <label className="cm-pending-only"><input type="checkbox" checked={pendingOnly} onChange={event => setPendingOnly(event.target.checked)}/> Solo pendientes</label>
      {available && !busy && entries.some(item => item.status !== 'published') &&
        <p className="cm-drag-tip" data-moving={gesture?.phase === 'moving' || undefined}>
          <svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 11a6 6 0 1 1 10 0"/>
            <path d="M8 16V8a2 2 0 0 1 4 0v5a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v2c0 3-1 5-3 8H11l-7-8a2 2 0 0 1 3-3l1 1Z"/>
          </svg>
          <span><strong>Mantén pulsado</strong> el contenido y <strong>arrástralo al calendario.</strong></span>
        </p>}
      <div className="cm-agenda__list" tabIndex={0}>
      {entries.length ? entries.map(item => {
        const draggable = available && !busy && item.status !== 'published'
        const ready = draggable && gesture?.id === item.id && gesture.phase === 'ready'
        return <article className="cm-agenda__item" key={item.id} draggable={draggable}
          data-ready={ready || undefined} onPointerDown={event => press(event,item)}
          onDragStart={event => startDrag(event,item)}>
          <span className="cm-agenda__item-icon" aria-hidden="true">
            <Icon name={item.media_kind === 'image' ? 'post' : 'video'}/>
          </span>
          <div><strong>{item.title}</strong><small>{item.drive_folder_path || 'Biblioteca'}{item.scheduled_date && ' · ' + item.scheduled_date.split('-').reverse().join('/')}</small></div>
          {item.status === 'published' ? <span className="cm-agenda__published">Publicado</span> :
            <button type="button" disabled={!draggable} onClick={() => begin(item, today)}>Elegir fecha</button>}
        </article>
      }) : <p className="cm-agenda__empty">{search || pendingOnly ? 'No hay contenidos con estos filtros.' : 'Añade contenidos a la biblioteca para planificarlos.'}</p>}
      </div></aside> </div>
    {dayDetail && <div className="cm-overlay">
      <Modal className="cm-modal cm-modal--small" title="cm-day-title" onDismiss={() => setDayDetail('')}>
        <div className="cm-heading">
          <h2 id="cm-day-title">{new Date(dayDetail + 'T12:00:00').toLocaleDateString('es-ES',{dateStyle:'long'})}</h2>
          <button type="button" aria-label="Cerrar" onClick={() => setDayDetail('')}>×</button>
        </div>
        <div className="cm-agenda-index">
          {itemsOn(dayDetail).map(item => <button key={item.id} type="button" onClick={() => {setDayDetail(''); onDetail(item)}}>
            <span>{item.scheduled_time?.slice(0,5) || 'Sin hora'}</span>
            <strong>{item.title}</strong><span>{statusNames[item.status]}</span>
          </button>)}
        </div>
      </Modal>
    </div>}
    {placement && <div className="cm-overlay"><Modal className="cm-modal cm-modal--small" title="cm-plan-title" onDismiss={cancelPlacement}><div className="cm-heading"><div><h2 id="cm-plan-title">Planificar publicación</h2><p className="cm-agenda__subject">{placement.item.title}</p></div><button type="button" aria-label="Cerrar" disabled={busy} onClick={cancelPlacement}>×</button></div><form className="cm-form" onSubmit={(event) => void save(event)}><label>Fecha<input type="date" min={today} required value={placement.date} onChange={(event) => setPlacement({ ...placement, date: event.target.value })} /></label><label>Hora ({settings.timezone})<input type="time" required value={placement.time} onChange={(event) => setPlacement({ ...placement, time: event.target.value })} /></label><p className="cm-wide cm-agenda__note">Se guardará como fecha prevista en RADAR. No se publicará automáticamente en Instagram.</p>{warnings.length > 0 && <div className="cm-wide cm-agenda__warning" role="status"><strong>Revisa la planificación</strong><ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></div>}{error && <p className="cm-wide cm-alert cm-alert--error" role="alert">{error}</p>}<div className="cm-wide cm-agenda__form-actions"><button type="button" disabled={busy} onClick={cancelPlacement}>Cancelar</button><button type="submit" className="cm-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar en la agenda'}</button></div></form></Modal></div>}
  </section>
}
