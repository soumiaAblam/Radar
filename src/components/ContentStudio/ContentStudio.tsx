import Icon, { type IconName } from '../Icon'
import { uploadVisual } from '../../lib/editorialMedia'
import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { loadContentPosts, saveContentPosts } from '../../lib/contentStudioStorage'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import type { ContentObjective, ContentPost, ContentStatus } from '../../types/contentStudio'
import type { RadarAccount } from '../../context/AccountContext'
import { defaultSettings, type ContentItem } from '../../lib/contentManagement'
import TodayContentEditor from '../EditorialAgenda/TodayContentEditor'
import './content-studio.css'

type ContentStudioProps = { account:RadarAccount }
type PlannedItem = ContentItem & { updated_at:string }

const objectives: Array<{ value: ContentObjective, label: string, icon: IconName }> = [
  { value: 'sell', label: 'Vender', icon: 'trend' }, { value: 'inform', label: 'Informar', icon: 'comment' },
  { value: 'students', label: 'Captar alumnos', icon: 'users' }, { value: 'engagement', label: 'Generar interacción', icon: 'heart' },
  { value: 'event', label: 'Promocionar un evento', icon: 'calendar' }, { value: 'other', label: 'Otro objetivo', icon: 'plus' },
]

const statusCopy: Record<ContentStatus, { label: string, tone: string }> = {
  draft: { label: 'Borrador', tone: 'slate' }, review: { label: 'Pendiente de revisión', tone: 'orange' },
  scheduled: { label: 'Programada', tone: 'blue' }, pending_authorization: { label: 'Pendiente de autorización', tone: 'pink' },
  published: { label: 'Publicada', tone: 'green' }, error: { label: 'Error de publicación', tone: 'red' },
}

function newPost(): ContentPost {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(), objective: 'engagement', customObjective: '', idea: '', mediaType: 'image', visualName: '', visualPrompt: '',
    description: '', hashtags: '', cta: '', status: 'draft', scheduledFor: '', previousDescriptions: [], createdAt: now, updatedAt: now,
  }
}

function tagsCount(value: string) { return value.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0 }

function formatDate(value: string) {
  if (!value) return 'Sin fecha'
  return new Date(value).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })
}

function ContentStudio({ account }: ContentStudioProps) {
  const accountId = account.id, username = account.handle
  const [posts, setPosts] = useState<ContentPost[]>(() => loadContentPosts(accountId))
  const [activeId, setActiveId] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | ContentStatus>('all')
  const [message, setMessage] = useState('')
  const [scheduling, setScheduling] = useState(false)
  const [isGeneratingText, setIsGeneratingText] = useState(false)
  const [isGeneratingVisual, setIsGeneratingVisual] = useState(false)
  const [planned, setPlanned] = useState<PlannedItem[]>([]), [plannedLoading, setPlannedLoading] = useState(false)
  const [plannedError, setPlannedError] = useState(''), [plannedEditor, setPlannedEditor] = useState<PlannedItem | null>(null)
  const [zone, setZone] = useState(defaultSettings.timezone), [reloadPlanned, setReloadPlanned] = useState(0)

  useEffect(() => {
    let active = true, version = 0
    const load = async () => {
      const current = ++version
      if (account.source !== 'instagram') { setPlanned([]); setPlannedLoading(false); return }
      setPlannedLoading(true); setPlannedError('')
      try {
        await ensureDemoSession()
        const settings = await supabase.from('content_editorial_settings').select('timezone').eq('account_id', accountId).maybeSingle()
        if (settings.error) throw settings.error
        const all:PlannedItem[] = []
        for (let offset = 0; ; offset += 1000) {
          const page = await supabase.from('editorial_content').select('*').eq('account_id', accountId).eq('status', 'scheduled').order('scheduled_date').order('scheduled_time').order('id').range(offset, offset + 999)
          if (page.error) throw page.error
          const entries = (page.data ?? []) as PlannedItem[]; all.push(...entries)
          if (entries.length < 1000) break
        }
        if (active && current === version) { setPlanned(all); setZone(settings.data?.timezone || defaultSettings.timezone) }
      } catch { if (active && current === version) setPlannedError('No se pudieron cargar los contenidos de la agenda. Comprueba la conexión.') }
      finally { if (active && current === version) setPlannedLoading(false) }
    }
    void load()
    const refresh = () => { if (document.visibilityState === 'visible') void load() }
    window.addEventListener('focus', refresh); window.addEventListener('radar:editorial-updated', refresh)
    return () => { active = false; window.removeEventListener('focus', refresh); window.removeEventListener('radar:editorial-updated', refresh) }
  }, [accountId, account.source, reloadPlanned])
  useEffect(() => { saveContentPosts(accountId, posts) }, [accountId, posts])
  useEffect(() => {
    const checkDuePosts = () => setPosts((current) => current.map((post) => post.status === 'scheduled' && !post.authorizedAt && post.scheduledFor && new Date(post.scheduledFor) <= new Date()
      ? { ...post, status: 'pending_authorization', updatedAt: new Date().toISOString() } : post))
    checkDuePosts()
    const interval = window.setInterval(checkDuePosts, 30000)
    return () => window.clearInterval(interval)
  }, [])

  const active = posts.find((post) => post.id === activeId) ?? null
  const visiblePosts = useMemo(() => posts.filter((post) => filter === 'all' || post.status === filter).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [filter, posts])

  const updateActive = (patch: Partial<ContentPost>) => {
    if (!active) return
    setPosts((current) => current.map((post) => post.id === active.id ? { ...post, ...patch, updatedAt: new Date().toISOString() } : post))
  }
  const createPost = () => { const post = newPost(); setPosts((current) => [post, ...current]); setActiveId(post.id); setMessage('Nuevo borrador creado y guardado automáticamente.') }
  const setStatus = (status: ContentStatus, success: string) => { if (!active) return; updateActive({ status }); setMessage(success) }

  const selectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || !active) return
    const type = file.type.startsWith('video/') ? 'video' : 'image'
    updateActive({ mediaType: type, visualName: file.name, previewUrl: URL.createObjectURL(file) })
    setMessage('Archivo preparado en esta sesión. Vuelve a elegirlo si recargas antes de programar.')
  }

  const generateText = async () => {
    if (!active) return
    setIsGeneratingText(true); setMessage('')
    try {
      await ensureDemoSession()
      const { data, error } = await supabase.functions.invoke('instagram-content-assistant', { body: {
        objective: active.objective, customObjective: active.customObjective, idea: active.idea, username, previousDescription: active.description,
      } })
      if (error || !data?.description) throw error ?? new Error('Sin propuesta de texto.')
      updateActive({ description: String(data.description).slice(0, 2200), hashtags: String(data.hashtags ?? '').split(/\s+/).slice(0, 30).join(' '), cta: String(data.cta ?? '').slice(0, 180), previousDescriptions: active.description ? [...active.previousDescriptions, active.description].slice(-5) : active.previousDescriptions })
      setMessage('Propuesta de IA preparada. Puedes editarla antes de cualquier acción.')
    } catch {
      setMessage('No se pudo generar el texto con IA. Comprueba que la función de contenido y GEMINI_API_KEY estén configuradas; puedes seguir editando manualmente.')
    } finally { setIsGeneratingText(false) }
  }

  const generateVisual = async () => {
    if (!active || !active.visualPrompt.trim()) { setMessage('Describe primero la imagen o vídeo que quieres generar.'); return }
    setIsGeneratingVisual(true); setMessage('')
    try {
      await ensureDemoSession()
      const { data, error } = await supabase.functions.invoke('instagram-content-visual', { body: { prompt: active.visualPrompt, mediaType: active.mediaType } })
      if (error || !data?.previewUrl) throw error ?? new Error('Sin visual generado.')
      updateActive({ visualName: 'Visual generado con IA', previewUrl: String(data.previewUrl) })
      setMessage('Visual generado. Revísalo y sustitúyelo si no representa tu marca.')
    } catch {
      setMessage('No se pudo generar el visual. La generación de vídeo requiere un proveedor compatible; puedes importar tu propio archivo.')
    } finally { setIsGeneratingVisual(false) }
  }

  const schedule = async () => {
    if (!active || scheduling) return
    if (!active.scheduledFor || !active.idea.trim()) return setMessage('Escribe una idea y elige una fecha con hora.')
    if (account.source !== 'instagram') {
      setStatus('scheduled', 'Fecha guardada solo en este navegador. Conecta una cuenta para programar en Instagram.')
      return
    }
    const caption = [active.description, active.cta, active.hashtags].map(part => part.trim()).filter(Boolean).join('\n\n')
    if (caption.length > 2200 || tagsCount(active.hashtags) > 30) return setMessage('El texto completo admite 2200 caracteres y 30 hashtags.')
    setScheduling(true)
    try {
      await ensureDemoSession()
      const [scheduled_date, scheduled_time] = active.scheduledFor.split('T')
      const media_path = active.previewUrl ? await uploadVisual(accountId, active.previewUrl, active.mediaType) : null
      const { error } = await supabase.from('editorial_content').insert({
        id: active.id, account_id: accountId, title: active.idea.trim().slice(0,200), description: caption,
        media_kind: active.mediaType, media_path, scheduled_date, scheduled_time, status: 'scheduled',
      })
      if (error) throw error
      setPosts(current => current.filter(post => post.id !== active.id))
      setActiveId(null)
      setMessage('Publicación guardada en la agenda. Puedes revisarla y autorizarla en Resumen.')
      window.dispatchEvent(new Event('radar:editorial-updated'))
    } catch (error) {
      setMessage(error instanceof Error && error.name === 'VisualError' ? error.message :
        'No se pudo programar. Revisa la conexión y comprueba si ya figura en la agenda. Conservamos el borrador.')
    } finally { setScheduling(false) }
  }
  const publishNow = () => {
    if (!active) return
    if (!window.confirm('¿Confirmas marcar esta publicación como publicada? RADAR no enviará nada a Instagram hasta activar la función de publicación de Meta.')) return
    updateActive({ status: 'published', publishedAt: new Date().toISOString() })
    setMessage('Marcada como publicada en el flujo local. No se ha enviado contenido a Instagram.')
  }

  return <section className="content-studio" aria-labelledby="content-studio-title">
    <header className="content-studio__header"><div><p>ESTUDIO DE CONTENIDO</p><h2 id="content-studio-title">Crea y controla tus próximas publicaciones</h2><span>Todo se guarda como borrador. La publicación real requiere tu autorización final.</span></div><button type="button" className="content-studio__create" onClick={createPost}>+ Crear publicación</button></header>
    <div className="content-studio__body" inert={scheduling}>
      <aside className="content-studio__queue" aria-label="Cola de publicaciones">
        <div className="content-studio__planned"><h3>Desde la agenda</h3><p>Elige un contenido para preparar su publicación.</p>{plannedLoading ? <p role="status">Cargando agenda…</p> : plannedError ? <p role="alert">{plannedError}</p> : planned.length ? <div className="content-studio__planned-list">{planned.map((item) => <button type="button" className="content-studio__planned-item" key={item.id} onClick={() => setPlannedEditor(item)}><strong>{item.title}</strong><small>{item.scheduled_date || 'Sin fecha'}{item.scheduled_time ? ` · ${item.scheduled_time.slice(0,5)}` : ''}</small><span><Icon name="edit" size={15}/> Editar publicación</span></button>)}</div> : <p>Los contenidos que coloques en la agenda aparecerán aquí.</p>}</div>
        <h3 className="content-studio__queue-title">Borradores de este navegador</h3>
        <div className="content-studio__filters"><button type="button" className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>Todas</button>{(Object.keys(statusCopy) as ContentStatus[]).map((status) => <button type="button" className={filter === status ? 'is-active' : ''} onClick={() => setFilter(status)} key={status}>{statusCopy[status].label}</button>)}</div>
        <div className="content-studio__post-list">{visiblePosts.length ? visiblePosts.map((post) => <button type="button" key={post.id} className={post.id === activeId ? 'content-studio__post is-selected' : 'content-studio__post'} onClick={() => setActiveId(post.id)}><span className={`content-studio__status content-studio__status--${statusCopy[post.status].tone}`}>{statusCopy[post.status].label}</span><strong>{post.idea || 'Nueva publicación'}</strong><small>{formatDate(post.scheduledFor || post.updatedAt)}</small>{post.status === 'published' && <em>Modo local: no enviada</em>}</button>) : <p className="content-studio__empty">Aún no hay publicaciones en la cola. Crea una para empezar.</p>}</div>
      </aside>
      {active ? <div className="content-studio__editor">
        <div className="content-studio__step"><span>1</span><div><h3>Objetivo y enfoque</h3><p>Define qué debe conseguir esta publicación.</p></div></div>
        <div className="content-studio__objectives">{objectives.map((item) => <button type="button" className={active.objective === item.value ? 'is-selected' : ''} key={item.value} onClick={() => updateActive({ objective: item.value })}><i><Icon name={item.icon}/></i>{item.label}</button>)}</div>
        {active.objective === 'other' && <label className="content-studio__field">Objetivo personalizado<input value={active.customObjective} onChange={(event) => updateActive({ customObjective: event.target.value })} placeholder="¿Qué quieres lograr?" /></label>}
        <label className="content-studio__field">Idea principal<textarea value={active.idea} onChange={(event) => updateActive({ idea: event.target.value })} placeholder="Resume el tema, el público y el mensaje que quieres transmitir." rows={3} /></label>

        <div className="content-studio__step"><span>2</span><div><h3>Visual</h3><p>Importa tu archivo o crea un visual con IA.</p></div></div>
        <div className="content-studio__media-actions"><label className="content-studio__file">Importar imagen o vídeo<input type="file" accept="image/*,video/*" onChange={selectFile} /></label><select aria-label="Tipo de contenido" value={active.mediaType} onChange={(event) => updateActive({ mediaType: event.target.value as ContentPost['mediaType'] })}><option value="image">Imagen</option><option value="video">Vídeo</option></select></div>
        <div className="content-studio__generate-visual"><input aria-label="Descripción del visual" value={active.visualPrompt} onChange={(event) => updateActive({ visualPrompt: event.target.value })} placeholder="Describe el visual que quieres generar con IA" /><button type="button" onClick={() => void generateVisual()} disabled={isGeneratingVisual}>{isGeneratingVisual ? 'Generando…' : 'Generar visual con IA'}</button></div>

        <div className="content-studio__step"><span>3</span><div><h3>Texto y hashtags</h3><p>La IA propone; tú decides la versión final.</p></div><button type="button" className="content-studio__ai-button" onClick={() => void generateText()} disabled={isGeneratingText}>{isGeneratingText ? 'Generando…' : '✦ Generar con IA'}</button></div>
        <label className="content-studio__field">Descripción<textarea value={active.description} maxLength={2200} onChange={(event) => updateActive({ description: event.target.value })} placeholder="Escribe o genera una descripción para Instagram." rows={6} /><small>{active.description.length}/2200 caracteres</small></label>
        <label className="content-studio__field">Hashtags<input value={active.hashtags} onChange={(event) => updateActive({ hashtags: event.target.value })} placeholder="#retorika #aprendizaje" /><small>{tagsCount(active.hashtags)}/30 hashtags</small></label>
        <label className="content-studio__field">Llamada a la acción<input value={active.cta} onChange={(event) => updateActive({ cta: event.target.value })} placeholder="Por ejemplo: Guarda este post y compártelo." /></label>
        {active.previousDescriptions.length > 0 && <details className="content-studio__versions"><summary>Versiones anteriores ({active.previousDescriptions.length})</summary>{active.previousDescriptions.map((version, index) => <button type="button" key={`${version}-${index}`} onClick={() => updateActive({ description: version })}>Restaurar versión {index + 1}</button>)}</details>}

        <div className="content-studio__step"><span>4</span><div><h3>Fecha prevista</h3><p>Zona horaria · {zone}. Programar requiere una autorización posterior para publicar.</p></div></div>
        <div className="content-studio__schedule"><label>Fecha y hora<input type="datetime-local" value={active.scheduledFor} onChange={(event) => updateActive({ scheduledFor: event.target.value })} /></label></div>
        <div className="content-studio__actions"><button type="button" onClick={() => setStatus('draft', 'Borrador guardado en este navegador.')}>Guardar borrador</button><button type="button" onClick={() => setStatus('review', 'Borrador marcado para revisión en este navegador.')}>Marcar para revisión</button><button type="button" disabled={scheduling || isGeneratingText || isGeneratingVisual} onClick={schedule}><Icon name="calendar"/> {scheduling ? 'Guardando…' : account.source === 'instagram' ? 'Programar publicación' : 'Guardar fecha prevista'}</button><button type="button" className="is-publish" onClick={publishNow}>Marcar como publicada manualmente</button></div>
      </div> : <div className="content-studio__welcome"><span><Icon name="sparkle"/></span><h3>Tu próximo contenido empieza aquí</h3><p>Crea una publicación, prepara el visual y revisa cada detalle antes de programarla.</p><button type="button" onClick={createPost}>Crear mi primera publicación</button></div>}
      {active && <aside className="content-studio__preview" aria-label="Vista previa de Instagram"><p>VISTA PREVIA</p><div className="instagram-post"><header><b><Icon name="instagram"/></b><strong>{username}</strong><span>•••</span></header><div className={`instagram-post__visual instagram-post__visual--${active.mediaType}`}>{active.previewUrl ? active.mediaType === 'video' ? <video src={active.previewUrl} controls muted /> : <img src={active.previewUrl} alt="Previsualización seleccionada" /> : <><i><Icon name={active.mediaType === 'video' ? 'video' : 'post'} size={34}/></i><span>{active.visualPrompt || 'Añade un visual para previsualizarlo aquí'}</span></>}</div><div className="instagram-post__content"><b>{username}</b> <span>{active.description || 'Tu descripción aparecerá aquí.'}</span><em>{active.hashtags}</em>{active.cta && <strong>{active.cta}</strong>}</div></div></aside>}
    </div>{message && <p className="content-studio__message" role="status">{message}</p>}
    {plannedEditor && <TodayContentEditor key={plannedEditor.id} item={plannedEditor} account={account} zone={zone} onClose={() => setPlannedEditor(null)} onSaved={() => { setPlannedEditor(null); setReloadPlanned((value) => value + 1); window.dispatchEvent(new Event('radar:editorial-updated')); setMessage('Cambios guardados en el contenido de la agenda. No se ha publicado en Instagram.') }} />}
  </section>
}

export default ContentStudio
