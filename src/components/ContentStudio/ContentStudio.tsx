import Icon, { type IconName } from '../Icon'
import { uploadVisual } from '../../lib/editorialMedia'
import { searchText } from '../../lib/publicationAnalytics'
import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { loadContentPosts, saveContentPosts } from '../../lib/contentStudioStorage'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import type { ContentObjective, ContentPost, ContentStatus } from '../../types/contentStudio'
import type { RadarAccount } from '../../context/AccountContext'
import { defaultSettings } from '../../lib/contentManagement'
import { Link } from 'react-router-dom'
import './content-studio.css'

type ContentStudioProps = { account:RadarAccount }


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
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | ContentStatus>('all')
  const [message, setMessage] = useState('')
  const [scheduling, setScheduling] = useState(false)
  const [isGeneratingText, setIsGeneratingText] = useState(false)
  const [isGeneratingVisual, setIsGeneratingVisual] = useState(false)
  const [zone, setZone] = useState(defaultSettings.timezone)
  useEffect(() => {
    if (account.source !== 'instagram') return
    let active = true
    void supabase.from('content_editorial_settings').select('timezone').eq('account_id', accountId).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        if (error) setMessage('Comprueba la zona horaria en la agenda antes de programar.')
        else setZone(data?.timezone || defaultSettings.timezone)
      })
    return () => { active = false }
  }, [accountId, account.source])
  useEffect(() => { saveContentPosts(accountId, posts) }, [accountId, posts])
  useEffect(() => {
    const checkDuePosts = () => setPosts((current) => current.map((post) => post.status === 'scheduled' && !post.authorizedAt && post.scheduledFor && new Date(post.scheduledFor) <= new Date()
      ? { ...post, status: 'pending_authorization', updatedAt: new Date().toISOString() } : post))
    checkDuePosts()
    const interval = window.setInterval(checkDuePosts, 30000)
    return () => window.clearInterval(interval)
  }, [])

  const active = posts.find((post) => post.id === activeId) ?? null
  const visiblePosts = useMemo(() => posts.filter(post => {
    if (filter !== 'all' && post.status !== filter) return false
    return !search.trim() || [post.idea, post.description, post.hashtags].some(value =>
      searchText(value ?? '').includes(searchText(search.trim())))
  }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [filter, posts, search])

  const updateActive = (patch: Partial<ContentPost>) => {
    if (!active) return
    setPosts((current) => current.map((post) => post.id === active.id ? { ...post, ...patch, updatedAt: new Date().toISOString() } : post))
  }
  const createPost = () => { const post = newPost(); setPosts((current) => [post, ...current]); setActiveId(post.id); setSearch(''); setFilter('all'); setMessage('Nuevo borrador creado y guardado automáticamente.') }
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
    <header className="content-studio__header"><div><p>ESTUDIO DE CONTENIDO</p><h2 id="content-studio-title">Crea y controla tus próximas publicaciones</h2><span>Todo se guarda como borrador. La publicación real requiere tu autorización final.</span></div></header>
    <div className="content-studio__body" inert={scheduling}>
      <aside className="content-studio__queue" aria-label="Cola de publicaciones">
        <div className="studio-links">
          <button type="button" onClick={createPost} disabled={scheduling}><Icon name="plus"/> Crear publicación</button>
          <Link to="/gestion-de-contenidos?vista=calendario"><Icon name="calendar"/> Calendario editorial <Icon name="arrow" size={16}/></Link>
          <a href="#schedule-heading"><Icon name="clock"/> Programadas <Icon name="down" size={16}/></a>
        </div>
        <label className="studio-status">En este navegador · {posts.length}
          <select value={filter} onChange={event => setFilter(event.target.value as ContentStatus | 'all')}>
            <option value="all">Todos los estados</option>
            {(Object.keys(statusCopy) as ContentStatus[]).map(status =>
              <option value={status} key={status}>{statusCopy[status].label}</option>)}
          </select>
        </label>
        {(posts.length > 1 || search) && <label className="queue-search">
          <span>Buscar borradores <small role="status">{visiblePosts.length} de {posts.length}</small></span>
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Idea, texto o hashtag"/>
        </label>}
        {active && !visiblePosts.includes(active) && <div className="queue-current" role="status">
          <span>El borrador abierto está fuera de los resultados.</span>
          <button type="button" className="queue-reset" onClick={() => { setSearch(''); setFilter('all') }}>Mostrar en la lista</button>
        </div>}
        <div className="content-studio__post-list">{visiblePosts.length ? visiblePosts.map((post) => <button type="button" key={post.id} aria-pressed={post.id === activeId} className={post.id === activeId ? 'content-studio__post is-selected' : 'content-studio__post'} onClick={() => setActiveId(post.id)}><span className={`content-studio__status content-studio__status--${statusCopy[post.status].tone}`}>{statusCopy[post.status].label}</span><strong>{post.idea || 'Nueva publicación'}</strong><small>{formatDate(post.scheduledFor || post.updatedAt)}</small>{post.status === 'published' && <em>Modo local: no enviada</em>}</button>) : <p className="content-studio__empty">{posts.length ? <>Sin resultados. {!active && <button className="queue-reset" onClick={() => { setSearch(''); setFilter('all') }}>Ver todos</button>}</> : 'Aquí aparecerán tus borradores.'}</p>}</div>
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
      </div> : <div className="content-studio__welcome"><span><Icon name="sparkle"/></span><h3>Tu próximo contenido empieza aquí</h3><p>Crea una publicación, prepara el visual y revisa cada detalle antes de programarla.</p><button type="button" onClick={createPost}>{posts.length ? 'Crear otro borrador' : 'Crear mi primera publicación'}</button></div>}
      {active && <aside className="content-studio__preview" aria-label="Vista previa de Instagram"><p>VISTA PREVIA</p><div className="instagram-post"><header><b><Icon name="instagram"/></b><strong>{username}</strong><span>•••</span></header><div className={`instagram-post__visual instagram-post__visual--${active.mediaType}`}>{active.previewUrl ? active.mediaType === 'video' ? <video src={active.previewUrl} controls muted /> : <img src={active.previewUrl} alt="Previsualización seleccionada" /> : <><i><Icon name={active.mediaType === 'video' ? 'video' : 'post'} size={34}/></i><span>{active.visualPrompt || 'Añade un visual para previsualizarlo aquí'}</span></>}</div><div className="instagram-post__content"><b>{username}</b> <span>{active.description || 'Tu descripción aparecerá aquí.'}</span><em>{active.hashtags}</em>{active.cta && <strong>{active.cta}</strong>}</div></div></aside>}
    </div>{message && <p className="content-studio__message" role="status">{message}</p>}

  </section>
}

export default ContentStudio
