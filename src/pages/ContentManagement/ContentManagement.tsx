import ContentIntro from './ContentIntro'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Header from '../../components/Header/Header'
import Sidebar from '../../components/Sidebar/Sidebar'
import { useAccount, type RadarAccount } from '../../context/AccountContext'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import { useRadarClock } from '../../lib/radarWorkspace'
import { dayKey, defaultSettings, editorialWarnings, parseDriveUrl, statusNames, type ContentEvent, type ContentItem, type ContentStatus, type EditorialSettings } from '../../lib/contentManagement'
import ContentIcon from './ContentIcon'
import LibraryCards from './LibraryCards'
import ContentTable from './ContentTable'
import ContentThumbnail from './ContentThumbnail'
import ContentCalendar from './ContentCalendar'
import DrivePanel, { type DriveSource } from './DrivePanel'
import './content-management.css'
import './events.css'
import './editor.css'
import './search.css'

const views = [
  ['library','Biblioteca de contenido','library','Organiza tus archivos'],
  ['calendar','Agenda de contenido','calendar','Planifica tus publicaciones'],
  ['events','Eventos','events','Agrupa por evento'],
] as const
type View = typeof views[number][0]
type Draft = { title: string; description: string; topics: string; event_id: string; recording_date: string; drive_url: string; media_kind: 'video' | 'image'; thumbnail_url: string; status: ContentStatus; scheduled_date: string; scheduled_time: string; notes: string; instagram_url: string }
const blank = (): Draft => ({ title: '', description: '', topics: '', event_id: '', recording_date: '', drive_url: '', media_kind: 'video', thumbnail_url: '', status: 'pending', scheduled_date: '', scheduled_time: '', notes: '', instagram_url: '' })
const fromItem = (item: ContentItem): Draft => ({ title: item.title, description: item.description, topics: item.topics.join(', '), event_id: item.event_id || '', recording_date: item.recording_date || '', drive_url: item.drive_url, media_kind: item.media_kind || 'video', thumbnail_url: item.thumbnail_url, status: item.status, scheduled_date: item.scheduled_date || '', scheduled_time: item.scheduled_time?.slice(0, 5) || '', notes: item.notes, instagram_url: item.instagram_url })
const safeHttps = (value: string) => { if (!value.trim()) return true; try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password } catch { return false } }
const csvCell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`

export default function ContentManagementPage() {
  const { selectedAccount } = useAccount()
  return <div className="dashboard-layout"><Sidebar /><div className="dashboard-shell"><Header title="Gestión de contenidos" showPeriod={false} />
    <ContentWorkspace key={selectedAccount.id} account={selectedAccount} />
  </div></div>
}

function ContentWorkspace({ account }: { account: RadarAccount }) {
  const clock = useRadarClock()
  const [items, setItems] = useState<ContentItem[]>([]), [events, setEvents] = useState<ContentEvent[]>([])
  const [settings, setSettings] = useState<EditorialSettings>(defaultSettings)
  const [loading, setLoading] = useState(account.source === 'instagram'), [busy, setBusy] = useState(false)
  const [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [view, setView] = useState<View>(() => new URLSearchParams(window.location.search).get('vista') === 'calendario' ? 'calendar' : 'library'), [search, setSearch] = useState(''), [status, setStatus] = useState('all'), [eventFilter, setEventFilter] = useState('all'), [topic, setTopic] = useState('all'), [dateFilter, setDateFilter] = useState('')
  const [sort, setSort] = useState('drive_order'), [selected, setSelected] = useState<string[]>([])
  const [folderFilter, setFolderFilter] = useState('all')
  const [driveSources, setDriveSources] = useState<DriveSource[]>([])
  const [libraryMode, setLibraryMode] = useState<'cards' | 'table'>('table')
  const [draft, setDraft] = useState<Draft | null>(null), [editing, setEditing] = useState<ContentItem | null>(null), [detail, setDetail] = useState<ContentItem | null>(null)
  const [eventDraft, setEventDraft] = useState<{ id?: string; name: string; event_date: string; location: string } | null>(null)
  const [formError, setFormError] = useState('')
  const available = account.source === 'instagram'
  const refresh = useCallback(async () => {
    await ensureDemoSession()
    const loadContent = async () => {
      const all: ContentItem[] = []
      let offset = 0
      while (true) {
        const page = await supabase.from('editorial_content').select('*').eq('account_id', account.id).order('created_at', { ascending: false }).order('id').range(offset, offset + 999)
        if (page.error) throw page.error
        const values = (page.data ?? []) as ContentItem[]
        all.push(...values)
        if (values.length < 1000) return all
        offset += values.length
      }
    }
    const [contentResult, eventResult, settingsResult] = await Promise.all([
      loadContent(),
      supabase.from('content_events').select('*').eq('account_id', account.id).order('name'),
      supabase.from('content_editorial_settings').select('timezone,avoid_consecutive_event,min_event_days,warn_topic,max_per_day').eq('account_id', account.id).maybeSingle(),
    ])
    if (eventResult.error || settingsResult.error) throw eventResult.error || settingsResult.error
    return { items: contentResult, events: (eventResult.data ?? []) as ContentEvent[], settings: (settingsResult.data ?? defaultSettings) as EditorialSettings }
  }, [account.id])
  const load = useCallback(async () => { const result = await refresh(); setItems(result.items); setEvents(result.events); setSettings(result.settings) }, [refresh])
  useEffect(() => { if (!available) return; let active = true; setLoading(true); void refresh().then((r) => { if (active) { setItems(r.items); setEvents(r.events); setSettings(r.settings) } }).catch(() => { if (active) setError('No pudimos abrir tu biblioteca. Revisa tu conexión y la configuración de Supabase.') }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [available, refresh])
  const mutate = async (work: () => PromiseLike<{ error: { code?: string } | null }>, message: string) => {
    if (busy) return false
    setBusy(true); setError(''); setNotice('')
    try { await ensureDemoSession(); const result = await work(); if (result.error) throw result.error; try { await load() } catch { setError('El cambio se guardó, pero no se pudo actualizar la vista. Recarga la página.') }; setNotice(message); return true }
    catch (cause) { setError((cause as { code?: string })?.code === '23505' ? 'Este archivo de Drive ya está en la biblioteca.' : 'No se pudo guardar el cambio. Comprueba la conexión y los permisos.'); return false }
    finally { setBusy(false) }
  }
  const eventName = (id: string | null) => events.find((event) => event.id === id)?.name || 'Sin evento'
  const topics = useMemo(() => [...new Set(items.flatMap((item) => item.topics))].sort((a, b) => a.localeCompare(b, 'es')), [items])
  const today = dayKey(clock), weekEnd = dayKey(new Date(clock.getFullYear(), clock.getMonth(), clock.getDate() + 6))
  const libraryItems = useMemo(() => items.map((item) => {
    const source = driveSources.find((entry) => entry.folder_id === item.drive_root_folder_id)
    const path = item.drive_folder_path || ''
    if (!source || !source.display_name || !(path === source.folder_name || path.startsWith(`${source.folder_name} / `))) return item
    return { ...item, drive_folder_path: source.display_name + path.slice(source.folder_name.length) }
  }), [items, driveSources])
  const folderKey = (item:ContentItem) => JSON.stringify([item.drive_root_folder_id || '', item.drive_folder_path || ''])
  const folders = [...new Map(libraryItems.filter((item) => item.drive_folder_path).map((item) => [folderKey(item), item.drive_folder_path!])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'es', { numeric:true }))
  const filtered = useMemo(() => libraryItems.filter((item) => (status === 'all' || (status === 'week' ? Boolean(item.scheduled_date && item.scheduled_date >= today && item.scheduled_date <= weekEnd) : item.status === status)) && (eventFilter === 'all' || item.event_id === eventFilter) && (topic === 'all' || item.topics.includes(topic)) && (folderFilter === 'all' || folderKey(item) === folderFilter) && (!dateFilter || item.scheduled_date === dateFilter || item.recording_date === dateFilter || item.drive_file_created_at?.slice(0, 10) === dateFilter) && `${item.title} ${item.description} ${(events.find((entry) => entry.id === item.event_id)?.name || 'Sin evento')}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())).sort((a, b) => sort === 'drive_order' ? (a.drive_folder_path || '\uffff').localeCompare(b.drive_folder_path || '\uffff', 'es', { numeric:true }) || (a.drive_root_folder_id || '').localeCompare(b.drive_root_folder_id || '') || (a.drive_source_name || a.title).localeCompare(b.drive_source_name || b.title, 'es', { numeric:true, sensitivity:'base' }) || (a.drive_sort_order ?? 999999) - (b.drive_sort_order ?? 999999) : sort === 'title' ? a.title.localeCompare(b.title, 'es') : sort === 'scheduled_date' ? (a.scheduled_date || '9999').localeCompare(b.scheduled_date || '9999') : b.created_at.localeCompare(a.created_at)), [libraryItems, status, eventFilter, topic, dateFilter, search, sort, events, today, weekEnd, folderFilter])
  const [moreFilters, setMoreFilters] = useState(false)
  const extras = [
    { active:eventFilter !== 'all', label:'Evento · ' + eventName(eventFilter), remove:() => setEventFilter('all') },
    { active:folderFilter !== 'all', label:'Carpeta · ' + (folders.find(([key]) => key === folderFilter)?.[1] ?? 'No disponible'), remove:() => setFolderFilter('all') },
    { active:topic !== 'all', label:'Temática · ' + topic, remove:() => setTopic('all') },
    { active:!!dateFilter, label:'Fecha · ' + dateFilter.split('-').reverse().join('/'), remove:() => setDateFilter('') },
  ].filter(chip => chip.active)
  const hasFilters = !!search || status !== 'all' || extras.length > 0
  const clearFilters = () => {
    setSearch('')
    setStatus('all')
    extras.forEach(chip => chip.remove())
  }
  const visibleIds = new Set(filtered.map(item => item.id))
  const hiddenCount = selected.filter(id => !visibleIds.has(id)).length
  const setStat = (next: string) => { setStatus(next); setView('library') }
  const openEdit = (item?: ContentItem) => { setDetail(null); setEditing(item ?? null); setDraft(item ? fromItem(item) : blank()); setFormError('') }
  const closeForm = () => { if (busy) return; if (JSON.stringify(draft) === JSON.stringify(editing ? fromItem(editing) : blank()) || window.confirm('¿Cerrar el formulario? Se perderán los cambios no guardados.')) { setDraft(null); setEditing(null); setFormError('') } }
  const save = async (event: FormEvent) => {
    event.preventDefault(); if (!draft) return
    const drive = parseDriveUrl(draft.drive_url)
    if (!draft.title.trim()) return setFormError('Escribe un título.')
    if (!drive.valid) return setFormError('Introduce un enlace HTTPS válido a un archivo de Google Drive.')
    if (!safeHttps(draft.thumbnail_url) || !safeHttps(draft.instagram_url)) return setFormError('Las direcciones deben empezar por https://.')
    if (draft.status === 'scheduled' && (!draft.scheduled_date || !draft.scheduled_time)) return setFormError('El contenido programado necesita fecha y hora.')
    const payload = { account_id: account.id, title: draft.title.trim(),
      ...(!editing || editing.description !== draft.description ? {description:draft.description} : {}),
      ...(!editing || editing.notes !== draft.notes ? {notes:draft.notes} : {}),
      topics: [...new Set(draft.topics.split(',').map((t) => t.trim()).filter(Boolean))], event_id: draft.event_id || null, recording_date: draft.recording_date || null, drive_url: draft.drive_url.trim(), drive_file_id: drive.id, media_kind: draft.media_kind, thumbnail_url: draft.thumbnail_url.trim(), status: draft.status, scheduled_date: draft.status === 'pending' ? null : draft.scheduled_date || null, scheduled_time: draft.status === 'pending' ? null : draft.scheduled_time || null, instagram_url: draft.instagram_url.trim() }
    if (payload.status === 'scheduled') { const warnings = editorialWarnings({ ...payload, id: editing?.id || 'new', created_at: '', published_at: null } as ContentItem, items, settings); if (warnings.length && !window.confirm(`${warnings.join('\n')}\n\n¿Programar igualmente?`)) return }
    const ok = await mutate(() => editing ? supabase.from('editorial_content').update({ ...payload, updated_at: new Date().toISOString() }).eq('account_id', account.id).eq('id', editing.id) : supabase.from('editorial_content').insert(payload), 'Contenido guardado.')
    if (ok) { setDraft(null); setEditing(null); setFormError('') }
    else setFormError('No se pudo guardar. Conservamos los cambios en esta ficha para que puedas reintentarlo.')
  }
  const changeStatus = async (item: ContentItem, next: ContentStatus) => {
    if (next === 'scheduled') { openEdit(item); setDraft({ ...fromItem(item), status: 'scheduled' }); return }
    await mutate(() => supabase.from('editorial_content').update({ status: next, ...(next === 'pending' ? { scheduled_date: null, scheduled_time: null } : {}), updated_at: new Date().toISOString() }).eq('account_id', account.id).eq('id', item.id), 'Estado actualizado. No se ha publicado en Instagram.')
  }
  const [toSchedule, setToSchedule] = useState<ContentItem | null>(null)
  const choose = (item: ContentItem) => {
    setToSchedule(item)
    setView('calendar')
    setNotice('')
  }
  const startEditing = choose
  const remove = (item: ContentItem) => { if (window.confirm(`¿Eliminar «${item.title}» de la biblioteca? El archivo de Drive no se modifica.`)) void mutate(() => supabase.from('editorial_content').delete().eq('account_id', account.id).eq('id', item.id), 'Registro eliminado.'); setDetail(null) }
  const duplicate = (item: ContentItem) => { setDetail(null); setEditing(null); setDraft({ ...fromItem(item), title: `${item.title} (copia)`, drive_url: '', status: 'pending', scheduled_date: '', scheduled_time: '' }); setFormError('La copia no incluye el enlace de Drive para evitar duplicados.') }
  const reschedule = async (item: ContentItem, date: string, time: string) => {
    if (item.status === 'published') { setError('Un contenido publicado no se puede reprogramar.'); return false }
    return mutate(() => supabase.from('editorial_content').update({ status: 'scheduled', scheduled_date: date, scheduled_time: time, updated_at: new Date().toISOString() }).eq('account_id', account.id).eq('id', item.id).neq('status', 'published').select('id').single(), 'Planificación actualizada en RADAR.')
  }
  const saveEvent = async (e: FormEvent) => { e.preventDefault(); if (!eventDraft?.name.trim()) return; const payload = { account_id: account.id, name: eventDraft.name.trim(), event_date: eventDraft.event_date || null, location: eventDraft.location.trim() }; const ok = await mutate(() => eventDraft.id ? supabase.from('content_events').update(payload).eq('account_id', account.id).eq('id', eventDraft.id) : supabase.from('content_events').insert(payload), 'Evento guardado.'); if (ok) setEventDraft(null) }
  const exportCsv = () => { const rows = [['Título','Descripción','Temáticas','Evento','Grabación','Drive','Estado','Fecha prevista','Hora prevista','Notas'], ...filtered.map((i) => [i.title,i.description,i.topics.join(', '),eventName(i.event_id),i.recording_date || '',i.drive_url,statusNames[i.status],i.scheduled_date || '',i.scheduled_time || '',i.notes])]; const blob = new Blob(['\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'biblioteca-contenidos.csv'; a.click(); URL.revokeObjectURL(url) }
  return <main className="dashboard-content cm">
    <ContentIntro/>
    <div className="cm-stats">{([['all','Archivos en biblioteca',items.length,'video'],['pending','Pendientes',items.filter((i) => i.status === 'pending').length,'pending'],['scheduled','Programados',items.filter((i) => i.status === 'scheduled').length,'calendar'],['published','Publicados',items.filter((i) => i.status === 'published').length,'published']] as const).map(([key,label,value,icon]) => <button type="button" key={key} aria-pressed={view === 'library' && status === key} onClick={() => setStat(key)}><span className="cm-stat-icon"><ContentIcon name={icon} /></span><div><small>{label}</small><strong>{loading || !available || error ? '—' : value}</strong></div><b className="cm-stat-arrow" aria-hidden="true">›</b></button>)}<button type="button" aria-pressed={view === 'events'} onClick={() => setView('events')}><span className="cm-stat-icon"><ContentIcon name="folder" /></span><div><small>Eventos con material</small><strong>{loading || !available || error ? '—' : new Set(items.map((i) => i.event_id).filter(Boolean)).size}</strong></div><b className="cm-stat-arrow" aria-hidden="true">›</b></button></div>
    <div className="cm-view-bar">
      <div className="aud-tabs cm-navigation" role="tablist" aria-label="Gestión de contenidos">
        {views.map(([id,label,icon,description], index) => <button type="button" key={id}
          role="tab" id={'cm-tab-' + id} aria-selected={view === id} aria-controls={'cm-panel-' + id}
          tabIndex={view === id ? 0 : -1} onClick={() => { setToSchedule(null); setView(id) }}
          onKeyDown={event => {
            if (!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return
            event.preventDefault()
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? views.length - 1 :
              (index + (event.key === 'ArrowRight' ? 1 : views.length - 1)) % views.length
            setToSchedule(null)
            setView(views[next][0])
            document.getElementById('cm-tab-' + views[next][0])?.focus()
          }}>
          <ContentIcon name={icon}/><strong>{label}</strong><small>{description}</small>
        </button>)}
      </div>
      <button type="button" className="cm-primary" disabled={!available || loading || busy} onClick={() => openEdit()}><Icon name="plus"/> Añadir contenido</button></div>
    {!available && <p className="cm-alert">Conecta una cuenta para guardar tu contenido.</p>}{loading && <p className="cm-alert" role="status">Cargando biblioteca…</p>}{error && <p className="cm-alert cm-alert--error" role="alert">{error}</p>}{notice && <p className="cm-alert cm-alert--success" role="status">{notice}</p>}
    <p className="cm-disclaimer">Planificar no publica en Instagram · Zona horaria: {settings.timezone}.</p>
    <div className="cm-view" role="tabpanel" id="cm-panel-library" aria-labelledby="cm-tab-library" hidden={view !== 'library'}>
    {view === 'library' && <DrivePanel accountId={account.id} available={available} onSynced={load} onSourcesChange={setDriveSources} />}
    {view === 'library' && <section className="cm-panel"><div className="cm-heading"><div><h2>Biblioteca</h2><p className="cm-result-count" role="status">{loading ? 'Cargando…' : hasFilters ? filtered.length + ' de ' + items.length + ' contenidos' : items.length + (items.length === 1 ? ' contenido' : ' contenidos')}</p></div><div className="cm-toolbar"><div className="cm-view-toggle" role="group" aria-label="Vista de la biblioteca"><button type="button" aria-pressed={libraryMode === 'cards'} onClick={() => setLibraryMode('cards')}><Icon name="grid"/> Tarjetas</button><button type="button" aria-pressed={libraryMode === 'table'} onClick={() => setLibraryMode('table')}><Icon name="list"/> Tabla</button></div><button onClick={exportCsv} disabled={!filtered.length}>Exportar CSV</button></div></div>
      <div className="cm-filters cm-search">
        <label className="cm-query"><Icon name="search"/><input type="search" aria-label="Buscar contenido" placeholder="Buscar título, descripción o evento" value={search} onChange={e => setSearch(e.target.value)}/></label>
        <select aria-label="Estado" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">Todos los estados</option><option value="pending">Pendientes</option><option value="selected">Seleccionados</option><option value="editing">En edición</option><option value="scheduled">Programados</option><option value="published">Publicados</option><option value="week">Próximos 7 días</option></select>
        <select aria-label="Ordenar por" value={sort} onChange={(e) => setSort(e.target.value)}><option value="drive_order">Orden de carpetas</option><option value="created_at">Más recientes</option><option value="title">Título</option><option value="scheduled_date">Fecha prevista</option></select>
        <button className="cm-refine" aria-expanded={moreFilters} aria-controls="cm-extra" onClick={() => setMoreFilters(!moreFilters)}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/></svg>
          Más filtros{extras.length > 0 && ' (' + extras.length + ')'}
        </button>
        <div id="cm-extra" hidden={!moreFilters}>
          <label>Evento<select aria-label="Evento" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}><option value="all">Todos los eventos</option>{events.map((e) => <option value={e.id} key={e.id}>{e.name}</option>)}</select></label>
          <label>Carpeta de Drive<select aria-label="Carpeta de Drive" value={folderFilter} onChange={(e) => setFolderFilter(e.target.value)}><option value="all">Todas las carpetas</option>{folders.map(([key, path]) => <option key={key} value={key}>{path}</option>)}</select></label>
          <label>Temática<select aria-label="Temática" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="all">Todas las temáticas</option>{topics.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Fecha de grabación, archivo o publicación<input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)}/></label>
        </div>
        {hasFilters && <div className="cm-applied">
          {extras.map(chip => <button key={chip.label} onClick={chip.remove} aria-label={'Quitar filtro ' + chip.label}>{chip.label}<Icon name="close" size={14}/></button>)}
          <button onClick={clearFilters}>Limpiar filtros</button>
        </div>}
      </div>
      {selected.length > 0 && <div className="cm-bulk"><strong>{selected.length} en la selección{hiddenCount > 0 && ' · ' + hiddenCount + ' fuera del filtro'}</strong><button disabled={busy} onClick={() => setSelected([])}>Quitar selección</button><button disabled={busy} onClick={() => { if (window.confirm(`¿Marcar ${selected.length} registros como pendientes y quitar sus fechas previstas?`)) void mutate(() => supabase.from('editorial_content').update({ status: 'pending', scheduled_date: null, scheduled_time: null }).eq('account_id', account.id).in('id', selected), 'Estados actualizados.').then((ok) => { if (ok) setSelected([]) }) }}>Marcar pendientes</button><button disabled={busy} onClick={() => { if (window.confirm(`¿Eliminar ${selected.length} registros? Los archivos de Drive no se modificarán.`)) void mutate(() => supabase.from('editorial_content').delete().eq('account_id', account.id).in('id', selected), 'Registros eliminados.').then((ok) => { if (ok) setSelected([]) }) }}><Icon name="trash" size={16}/> Eliminar</button></div>}
      {!filtered.length ? <div className="cm-empty">{loading ? 'Cargando contenido…' : items.length ? 'No encontramos archivos con estos filtros.' : 'Añade tu primer contenido o importa una carpeta de Google Drive.'}</div> : libraryMode === 'cards' ? <LibraryCards groupFolders={sort === 'drive_order'} items={filtered} selected={selected} busy={busy} eventName={eventName} thumbnail={(item) => <ContentThumbnail item={item} accountId={account.id} />} onSelect={(id, checked) => setSelected((current) => checked ? [...current, id] : current.filter((value) => value !== id))} onDetail={setDetail} onEdit={openEdit} onDuplicate={duplicate} onRemove={remove} onStatus={(item, next) => void changeStatus(item, next)} onChoose={(item) => void choose(item)} onStartEditing={(item) => void startEditing(item)} /> : <ContentTable groupFolders={sort === 'drive_order'} items={filtered} events={events} accountId={account.id} selected={selected} busy={busy} onSelect={(id, checked) => setSelected((current) => checked ? [...new Set([...current, id])] : current.filter((value) => value !== id))} onSelectPage={(ids, checked) => setSelected((current) => checked ? [...new Set([...current, ...ids])] : current.filter((id) => !ids.includes(id)))} onDetail={setDetail} onEdit={openEdit} onDuplicate={duplicate} onRemove={remove} onStatus={(item, next) => void changeStatus(item, next)} onChoose={(item) => void choose(item)} onStartEditing={(item) => void startEditing(item)} />}
    </section>}
    </div>
    <div role="tabpanel" id="cm-panel-calendar" aria-labelledby="cm-tab-calendar" hidden={view !== 'calendar'}>
    {view === 'calendar' && <ContentCalendar initialItem={toSchedule} items={items} settings={settings} busy={busy} available={available} eventName={eventName} onDetail={setDetail} onSchedule={reschedule} />}
    </div>
    <div role="tabpanel" id="cm-panel-events" aria-labelledby="cm-tab-events" hidden={view !== 'events'}>
    {view === 'events' && <section className="cm-panel">
      <div className="cm-heading">
        <div><h2>Eventos</h2><p className="cm-events-help">Agrupa el material de cada jornada y revisa qué queda por publicar.</p></div>
        <button className="cm-primary" disabled={!available || busy} onClick={() => setEventDraft({ name:'',event_date:'',location:'' })}><Icon name="plus"/> Crear evento</button>
      </div>
      {!events.length ? <div className="cm-empty">{loading ? 'Cargando eventos…' : 'Crea un evento y selecciónalo al editar la ficha de cada archivo.'}</div> :
        <div className="cm-event-grid">{events.map(e => {
          const related = items.filter(item => item.event_id === e.id)
          const date = e.event_date ? new Date(e.event_date + 'T12:00:00') : null
          const counts = (Object.keys(statusNames) as ContentStatus[]).map(status => ({
            status, count:related.filter(item => item.status === status).length,
          })).filter(row => row.count > 0)
          return <article className="cm-event" key={e.id}>
            <header>
              <span className="cm-date-leaf" aria-hidden="true">{date ? <>
                {date.toLocaleDateString('es-ES',{month:'short'})}<b>{date.getDate()}</b>
              </> : <Icon name="calendar" size={26}/>}</span>
              <div><h3>{e.name}</h3>
                <p>{date ? date.toLocaleDateString('es-ES',{dateStyle:'medium'}) : 'Sin fecha'}{e.location && ' · ' + e.location}</p>
              </div>
            </header>
            <strong>{related.length === 1 ? '1 archivo' : related.length + ' archivos'}</strong>
            {counts.length ? <>
              <div className="cm-breakdown" aria-hidden="true">{counts.map(row =>
                <span key={row.status} data-state={row.status} style={{flex:row.count}}/>)}</div>
              <ul>{counts.map(row => <li key={row.status} data-state={row.status}>{statusNames[row.status]} <b>{row.count}</b></li>)}</ul>
            </> : <p>Selecciona este evento en la ficha de un contenido para vincularlo.</p>}
            <div className="cm-event-actions">
              <button onClick={() => { clearFilters(); setEventFilter(e.id); setView('library') }}>Ver contenidos <Icon name="arrow" size={16}/></button>
              <button onClick={() => setEventDraft({ id:e.id,name:e.name,event_date:e.event_date || '',location:e.location })}><Icon name="edit" size={16}/> Editar</button>
            </div>
          </article>
        })}</div>}
    </section>}
    </div>
    {draft && <div className="cm-overlay">
      <Modal className="cm-modal cm-editor" title="cm-form-title" onDismiss={closeForm}>
        <div className="cm-heading"><h2 id="cm-form-title">{editing ? 'Editar contenido' : 'Añadir contenido'}</h2>
          <button type="button" disabled={busy} onClick={closeForm} aria-label="Cerrar">×</button>
        </div>
        <form onSubmit={e => void save(e)} className="cm-form">
          <fieldset className="cm-wide">
            <legend><Icon name="post"/> Contenido</legend>
            <label >Título<input required maxLength={200} value={draft.title} onChange={(e) => setDraft({ ...draft,title:e.target.value })} /></label>
            <label>Tipo de archivo<select value={draft.media_kind} onChange={(e) => setDraft({ ...draft,media_kind:e.target.value as 'video' | 'image' })}><option value="video">Vídeo</option><option value="image">Imagen</option></select></label>
            <label className="cm-wide">Descripción<textarea rows={3} value={draft.description} onChange={e => setDraft({...draft,description:e.target.value})}/></label>
            <label className="cm-wide"><span>Temáticas <small>(separadas por comas)</small></span><input value={draft.topics} onChange={(e) => setDraft({ ...draft,topics:e.target.value })} /></label>
            <label>Evento<select value={draft.event_id} onChange={(e) => setDraft({ ...draft,event_id:e.target.value })}><option value="">Sin evento</option>{events.map((e) => <option value={e.id} key={e.id}>{e.name}</option>)}</select></label>
            <label>Fecha de grabación<input type="date" value={draft.recording_date} onChange={(e) => setDraft({ ...draft,recording_date:e.target.value })} /></label>
          </fieldset>
          <fieldset className="cm-wide">
            <legend><Icon name="calendar"/> Planificación</legend>
            <label className="cm-wide">Estado<select value={draft.status} onChange={(e) => setDraft({ ...draft,status:e.target.value as ContentStatus })}>{Object.entries(statusNames).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            {draft.status === 'pending' ? <p className="cm-wide">Al guardar como pendiente, el contenido queda sin fecha ni hora.</p> : <>
              <label>Fecha de publicación prevista<input required={draft.status === 'scheduled'} type="date" value={draft.scheduled_date} onChange={(e) => setDraft({ ...draft,scheduled_date:e.target.value })} /></label>
              <label>Hora prevista ({settings.timezone})<input required={draft.status === 'scheduled'} type="time" value={draft.scheduled_time} onChange={(e) => setDraft({ ...draft,scheduled_time:e.target.value })} /></label>
            </>}
            <label className="cm-wide">Notas internas<textarea rows={2} value={draft.notes} onChange={e => setDraft({...draft,notes:e.target.value})}/></label>
          </fieldset>
          <fieldset className="cm-wide">
            <legend><Icon name="folder"/> Enlaces opcionales</legend>
            <label className="cm-wide">Enlace del archivo de Google Drive<input type="url" value={draft.drive_url} onChange={(e) => setDraft({ ...draft,drive_url:e.target.value })} placeholder="https://drive.google.com/file/d/…" /></label>
            <label className="cm-wide">URL HTTPS de miniatura<input type="url" value={draft.thumbnail_url} onChange={(e) => setDraft({ ...draft,thumbnail_url:e.target.value })} /></label>
            <label className="cm-wide">URL de Instagram<input type="url" value={draft.instagram_url} onChange={(e) => setDraft({ ...draft,instagram_url:e.target.value })} /></label>
          </fieldset>
          <footer className="cm-wide">
            {formError && <p role="alert" className="cm-alert cm-alert--error">{formError}</p>}
            <button type="button" disabled={busy} onClick={closeForm}>Cancelar</button>
            <button className="cm-primary" type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contenido'}</button>
          </footer>
        </form>
      </Modal>
    </div>}
    {eventDraft && <div className="cm-overlay"><Modal className="cm-modal cm-modal--small" title="cm-event-title" onDismiss={() => { if (!busy && window.confirm('¿Descartar los cambios del evento?')) setEventDraft(null) }}><div className="cm-heading"><h2 id="cm-event-title">{eventDraft.id ? 'Editar evento' : 'Nuevo evento'}</h2><button aria-label="Cerrar" onClick={() => { if (window.confirm('¿Descartar los cambios del evento?')) setEventDraft(null) }}>×</button></div><form className="cm-form" onSubmit={(e) => void saveEvent(e)}><label className="cm-wide">Nombre<input required maxLength={160} value={eventDraft.name} onChange={(e) => setEventDraft({ ...eventDraft,name:e.target.value })} /></label><label>Fecha<input type="date" value={eventDraft.event_date} onChange={(e) => setEventDraft({ ...eventDraft,event_date:e.target.value })} /></label><label>Lugar<input value={eventDraft.location} onChange={(e) => setEventDraft({ ...eventDraft,location:e.target.value })} /></label><button className="cm-primary" disabled={busy}>Guardar evento</button></form></Modal></div>}
    {detail && <div className="cm-overlay"><Modal className="cm-modal cm-modal--small cm-file" title="cm-detail-title" onDismiss={() => setDetail(null)}><div className="cm-heading"><h2 id="cm-detail-title">{detail.title}</h2><button aria-label="Cerrar" onClick={() => setDetail(null)}>×</button></div><ContentThumbnail item={detail} accountId={account.id} /><p>{detail.description || 'Sin descripción'}</p><p><b>Evento:</b> {eventName(detail.event_id)}</p><p><b>Temáticas:</b> {detail.topics.join(', ') || 'Sin temática'}</p><p><b>Estado:</b> {statusNames[detail.status]}</p><p><b>Fecha prevista:</b> {detail.scheduled_date?.split('-').reverse().join('/') || 'Sin fecha'} {detail.scheduled_time?.slice(0,5)}</p><p><b>Notas:</b> {detail.notes || 'Sin notas'}</p><div className="cm-toolbar">{detail.drive_url && parseDriveUrl(detail.drive_url).valid && <a href={detail.drive_url} target="_blank" rel="noopener noreferrer">Abrir en Drive <Icon name="external"/></a>}<button onClick={() => openEdit(detail)}>Editar / Reprogramar</button><button onClick={() => duplicate(detail)}>Duplicar</button><button onClick={() => remove(detail)}><Icon name="trash" size={16}/> Eliminar</button></div></Modal></div>}
  </main>
}
