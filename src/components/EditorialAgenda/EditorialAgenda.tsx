import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { RadarAccount } from '../../context/AccountContext'
import { dayInTimeZone, scheduledPosts } from '../../lib/editorialAgenda'
import { defaultSettings, type ContentItem } from '../../lib/contentManagement'
import { useRadarClock } from '../../lib/radarWorkspace'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import ContentThumbnail from '../../pages/ContentManagement/ContentThumbnail'
import SectionHeading from '../SectionHeading'
import Icon from '../Icon'
import TodayContentEditor from './TodayContentEditor'
import './editorial-agenda.css'

type Props = { account: RadarAccount; mode: 'today' | 'upcoming' }
type AgendaItem = ContentItem & { updated_at: string }
const states = {
  authorized:'Autorizada', sending:'En curso', failed:'Error de publicación', review:'Verificar envío en Instagram',
  published:'Publicada', pending:'Pendiente de autorización', unavailable:'No se pudo consultar la autorización',
}
type State = keyof typeof states

export default function EditorialAgenda({ account, mode }: Props) {
  const [items, setItems] = useState<AgendaItem[]>([])
  const [orders, setOrders] = useState<Record<string,State>>({})
  const [pending, setPending] = useState('')
  const [revision, refresh] = useState(0)
  const [failedId, setFailedId] = useState('')
  const [notice, setNotice] = useState('')
  const [zone, setZone] = useState(defaultSettings.timezone)
  const [loading, setLoading] = useState(account.source === 'instagram')
  const [error, setError] = useState('')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const now = useRadarClock()
  const today = dayInTimeZone(now, zone)
  const dashboard = mode === 'upcoming'
  const requested = dashboard ? null : params.get('publicacion')

  useEffect(() => {
    let active = true, version = 0
    if (account.source !== 'instagram') return
    const load = async () => {
      const current = ++version
      try {
        await ensureDemoSession()
        const settings = await supabase.from('content_editorial_settings').select('timezone').eq('account_id', account.id).maybeSingle()
        if (settings.error) throw settings.error
        const nextZone = settings.data?.timezone || defaultSettings.timezone
        const all: AgendaItem[] = []
        const statuses: Record<string, State> = {}
        while (true) {
          const result = await supabase.from('editorial_content').select('*', { count:'exact' })
            .eq('account_id', account.id).eq('status', 'scheduled')
            .order('scheduled_date').order('scheduled_time').order('id').range(all.length, all.length + 199)
          if (result.error) throw result.error
          const page = result.data as AgendaItem[]
          if (!page.length) break
          const auth = await supabase.from('publication_orders').select('content_id,state')
            .eq('account_id', account.id).in('content_id', page.map(item => item.id))
          if (auth.error) page.forEach(item => { statuses[item.id] = 'unavailable' })
          else auth.data.forEach(order => { statuses[order.content_id] = order.state })
          all.push(...page)
          if (result.count !== null && all.length >= result.count) break
        }
        if (active && current === version) {
          setItems(all); setOrders(statuses); setZone(nextZone); setError('')
        }
      } catch {
        if (active && current === version) setError('No se pudo actualizar la agenda. Comprueba tu conexión.')
      } finally { if (active && current === version) setLoading(false) }
    }
    void load()
    const reload = () => { if (document.visibilityState === 'visible') void load() }
    const timer = window.setInterval(reload, 60000)
    window.addEventListener('focus', reload)
    window.addEventListener('radar:editorial-updated', reload)
    return () => {
      active = false; window.clearInterval(timer)
      window.removeEventListener('focus', reload)
      window.removeEventListener('radar:editorial-updated', reload)
    }
  }, [account.id, account.source, today, revision])

  const selected = items.find(item => item.id === requested)
  const editing = selected && !['sending','review','published'].includes(orders[selected.id]) ? selected : null
  const closeEditor = () => {
    const next = new URLSearchParams(params)
    next.delete('publicacion')
    navigate({search:next.toString(),hash:'#estudio'}, {replace:true})
  }
  const authorize = async (item: AgendaItem) => {
    if (pending) return
    setPending(item.id); setFailedId(''); setNotice('')
    try {
      await ensureDemoSession()
      const { data, error } = await supabase.functions.invoke('instagram-publish', {
        body: { accountId: account.id, contentId: item.id, version: item.updated_at, zone },
      })
      if (error || data?.authorized !== item.id) {
        setFailedId(item.id)
        const payload = await error?.context?.clone?.().json().catch(() => null)
        setNotice(payload?.error || 'No se pudo confirmar la autorización. Comprueba la conexión y los permisos.')
      } else {
        setOrders(current => ({ ...current, [item.id]: 'authorized' }))
      }
    } catch { setFailedId(item.id); setNotice('No se pudo verificar la autorización. Vuelve a intentarlo.') }
    finally { setPending(''); refresh(v => v + 1) }
  }
  const visible = scheduledPosts(items, dashboard ? today : '', 'upcoming')
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone:zone, hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(now)
  const locked = selected && !editing
  return <section className="agenda" aria-labelledby="schedule-heading">
    <SectionHeading icon="calendar" title="Publicaciones programadas" id="schedule-heading">
      <Link to="/gestion-de-contenidos?vista=calendario">Abrir agenda <Icon name="arrow"/></Link>
    </SectionHeading>
    {error && <p role="alert">{error} <button onClick={() => refresh(v => v+1)}>Reintentar</button></p>}
    {notice && <p role="status">{notice}</p>}
    {loading ? <p role="status">Cargando agenda…</p> : !visible.length && !error ?
      <p className="rr-empty"><Icon name="calendar" size={22}/>No hay publicaciones programadas.</p> :
      <ul className="agenda-list">{visible.map(item => {
        const state = orders[item.id] ?? 'pending'
        const canApprove = state === 'pending' || state === 'failed'
        const overdue = (item.scheduled_date || '') + 'T' + item.scheduled_time?.slice(0,5) <= today + 'T' + clock
        let reason = ''
        if (canApprove) {
          if (account.connectionStatus !== 'connected' || account.level !== 'advanced') reason = 'Conecta la cuenta con Meta avanzado.'
          else if (overdue) reason = 'Elige una fecha futura en Ver publicación.'
          else if (!item.media_path) reason = 'Adjunta el archivo en Ver publicación.'
        }
        const link = '/publicaciones?publicacion=' + encodeURIComponent(item.id)
        return <li key={item.id} id={'post-' + item.id}>
          <ContentThumbnail accountId={account.id} item={item}/>
          <div>
            <strong>{item.title}</strong>
            <span><Icon name="instagram" size={15}/> Instagram · @{account.handle} · {item.media_kind === 'image' ? 'Imagen' : 'Vídeo'}</span>
            <time><Icon name="calendar" size={15}/> {item.scheduled_date === today ? 'Hoy' : item.scheduled_date?.split('-').reverse().join('/')} · {item.scheduled_time?.slice(0,5)} · {zone}</time>
            <span role="status" className={'schedule-state state-' + state}>
              {state === 'authorized' && <Icon name="check" size={16}/>}
              {pending === item.id ? 'Autorizando…' : failedId === item.id && canApprove ? 'Error de autorización' : states[state]}
            </span>
            {reason && <span>{reason}</span>}
          </div>
          <div className="agenda-actions">
            {state === 'unavailable' && <button onClick={() => refresh(value => value + 1)}>Reintentar</button>}
            {canApprove && !reason && !error &&
              <button disabled={!!pending} onClick={() => authorize(item)}><Icon name="shield"/>{pending === item.id ? 'Autorizando…' : 'Autorizar'}</button>}
            <Link to={link}>Ver publicación <Icon name="arrow" size={15}/></Link>
          </div>
        </li>
      })}</ul>}
    {locked && <div className="rr-empty" role="status"><strong>{selected.title}</strong>
      {selected.description} · {states[orders[selected.id]]}</div>}
    {requested && !loading && !selected && !error && <p role="status">Esta publicación ya no está programada para la cuenta activa.</p>}
    {editing && <TodayContentEditor key={editing.id} item={editing} account={account} zone={zone}
      onClose={closeEditor} onSaved={() => {
        closeEditor(); setFailedId(''); window.dispatchEvent(new Event('radar:editorial-updated')); setNotice('Cambios guardados en la agenda.')
      }}/>}
  </section>
}
