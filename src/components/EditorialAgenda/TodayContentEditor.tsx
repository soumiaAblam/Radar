import ContentThumbnail from '../../pages/ContentManagement/ContentThumbnail'
import { uploadVisual } from '../../lib/editorialMedia'
import Icon from '../Icon'
import Modal from '../../components/Modal'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { RadarAccount } from '../../context/AccountContext'
import { parseDriveUrl, type ContentItem } from '../../lib/contentManagement'
import { ensureDemoSession, supabase } from '../../lib/supabase'

type History = { published_at: string | null; media_type: string; views: number | null; likes: number | null; comments: number | null; saves: number | null; shares: number | null }
type Props = { item: ContentItem & { updated_at: string }; account: RadarAccount; zone: string; onClose: () => void; onSaved: () => void }

function splitCaption(value: string) {
  const match = value.match(/(?:^|\n\s*\n)((?:#[\p{L}\p{N}_]+(?:\s+|$))+)$/u)
  return match && match.index !== undefined ? { description: value.slice(0, match.index).trimEnd(), hashtags: match[1].trim() } : { description: value, hashtags: '' }
}

function recommendation(history: History[], date: string, format: string, zone: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const desiredDay = new Date(`${date}T12:00:00Z`).getUTCDay()
  if (!Number.isFinite(desiredDay)) return null
  const groups = new Map<number, { sum: number; count: number }>()
  for (const post of history) {
    if (post.media_type?.toLowerCase() !== format || !post.published_at || !post.views || post.views <= 0) continue
    const instant = new Date(post.published_at)
    if (!Number.isFinite(instant.getTime()) || instant.getTime() > Date.now()) continue
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(instant)
    const value = (type: string) => parts.find((part) => part.type === type)?.value || ''
    const day = new Date(`${value('year')}-${value('month')}-${value('day')}T12:00:00Z`).getUTCDay()
    if (day !== desiredDay) continue
    const hour = Number(value('hour'))
    const engagement = ((post.likes ?? 0) + (post.comments ?? 0) + (post.saves ?? 0) + (post.shares ?? 0)) / post.views
    const group = groups.get(hour) ?? { sum: 0, count: 0 }
    group.sum += engagement; group.count++; groups.set(hour, group)
  }
  const total = [...groups.values()].reduce((sum, group) => sum + group.count, 0)
  const best = [...groups.entries()].filter(([, group]) => group.count >= 2).sort((a, b) => b[1].sum / b[1].count - a[1].sum / a[1].count || b[1].count - a[1].count)[0]
  return total >= 3 && best ? { time: `${String(best[0]).padStart(2, '0')}:00`, count: best[1].count, total } : null
}

export default function TodayContentEditor({ item: original, account, zone, onClose, onSaved }: Props) {
  const [item] = useState(original)
  const initial = splitCaption(item.description || '')
  const [description, setDescription] = useState(initial.description), [hashtags, setHashtags] = useState(initial.hashtags)
  const [script, setScript] = useState(item.notes || '')
  const [date, setDate] = useState(item.scheduled_date || ''), [time, setTime] = useState(item.scheduled_time?.slice(0, 5) || '')
  const [file, setFile] = useState<File | null>(null)
  const [format, setFormat] = useState(item.media_kind === 'image' ? 'image' : 'reel'), [history, setHistory] = useState<History[]>([])
  const [historyError, setHistoryError] = useState(false), [historyLoading, setHistoryLoading] = useState(true)
  const [busy, setBusy] = useState(false), [generating, setGenerating] = useState(false), [message, setMessage] = useState('')
  const closeEditor = () => {
    const changed = file || description !== initial.description || hashtags !== initial.hashtags || script !== (item.notes || '') || date !== (item.scheduled_date || '') || time !== (item.scheduled_time?.slice(0, 5) || '')
    if (!changed || window.confirm('¿Cerrar el editor? Se perderán los cambios que no hayas guardado.')) onClose()
  }
  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        await ensureDemoSession()
        const all: History[] = []
        for (let offset = 0; ; offset += 1000) {
          const result = await supabase.from('media_metrics').select('published_at,media_type,views,likes,comments,saves,shares').eq('account_id', account.id).order('published_at', { ascending: false }).range(offset, offset + 999)
          if (result.error) throw result.error
          const page = (result.data ?? []) as History[]; all.push(...page)
          if (page.length < 1000) break
        }
        if (active) setHistory(all)
      } catch { if (active) setHistoryError(true) } finally { if (active) setHistoryLoading(false) }
    }
    void load()
    return () => { active = false }
  }, [account.id])
  const suggestion = useMemo(() => { try { return recommendation(history, date, format, zone) } catch { return null } }, [history, date, format, zone])
  const generate = async () => {
    if ((description || hashtags) && !window.confirm('La sugerencia sustituirá la descripción y los hashtags del editor. ¿Continuar?')) return
    setGenerating(true); setMessage('')
    try {
      await ensureDemoSession()
      const { data, error } = await supabase.functions.invoke('instagram-content-assistant', { body: { objective:'engagement', idea: `${item.title}\n${script}\n${description}`.trim(), username: account.handle } })
      if (error || !data?.description) throw error || new Error('Sin propuesta')
      setDescription([String(data.description).trim(), String(data.cta || '').trim()].filter(Boolean).join('\n\n'))
      setHashtags(String(data.hashtags || '').trim())
      setMessage('Sugerencia preparada. Revísala y edítala antes de guardar.')
    } catch { setMessage('No se pudo obtener la sugerencia de IA. Puedes editar el texto manualmente.') } finally { setGenerating(false) }
  }
  const save = async (event: FormEvent) => {
    event.preventDefault()
    const tags = hashtags.trim().split(/\s+/).filter(Boolean)
    const caption = [description.trim(), tags.join(' ')].filter(Boolean).join('\n\n')
    if (tags.length > 30 || tags.some((tag) => !/^#[\p{L}\p{N}_]+$/u.test(tag))) return setMessage('Introduce hasta 30 hashtags, separados por espacios y comenzando por #.')
    if (caption.length > 2200) return setMessage('La descripción y los hashtags juntos no pueden superar 2200 caracteres.')
    if (!date || !time) return setMessage('Elige una fecha y una hora para la agenda.')
    setBusy(true); setMessage('')
    try {
      await ensureDemoSession()
      const media_path = file ? await uploadVisual(account.id, file, item.media_kind ?? 'video') : undefined
      const result = await supabase.from('editorial_content').update({ media_path, description:caption, notes:script, scheduled_date:date, scheduled_time:time, updated_at:new Date().toISOString() }).eq('account_id', account.id).eq('id', item.id).eq('status', 'scheduled').eq('updated_at', item.updated_at).select('id').maybeSingle()
      if (result.error) throw result.error
      if (!result.data) { setMessage('Este contenido ha cambiado en otra ventana. Cierra el editor y vuelve a abrirlo para no sobrescribir los cambios.'); return }
      onSaved()
    } catch (error) { setMessage(error instanceof Error && error.name === 'VisualError' ? error.message : 'No se pudieron guardar los cambios. Comprueba la conexión o si la publicación está en curso.') } finally { setBusy(false) }
  }
  return <div className="today-editor__overlay"><Modal className="today-editor" title="today-editor-title" onDismiss={() => { if (!busy && !generating) closeEditor() }}>
    <header><div><p>ESTUDIO DE CONTENIDO</p><h2 id="today-editor-title">{item.title}</h2></div><button type="button" aria-label="Cerrar editor" disabled={busy || generating} onClick={closeEditor}>×</button></header>
    <form onSubmit={(event) => void save(event)}>
      <ContentThumbnail accountId={account.id} item={item}/>
      {item.drive_url && parseDriveUrl(item.drive_url).valid && <a href={item.drive_url} target="_blank" rel="noopener noreferrer">Ver archivo en Drive <Icon name="external"/></a>}
      <label>{item.media_path ? 'Sustituir archivo para Instagram' : 'Adjuntar archivo para Instagram'} ({item.media_kind === 'image' ? 'JPEG' : 'MP4 o MOV'})
        <input type="file" accept={item.media_kind === 'image' ? 'image/jpeg' : 'video/mp4,video/quicktime'} onChange={event => setFile(event.target.files?.[0] ?? null)}/>
      </label>
      <label>Guion y notas<textarea rows={4} value={script} onChange={(event) => setScript(event.target.value)} placeholder="Prepara aquí el guion o conserva las notas de la publicación." /></label>
      <div className="today-editor__ai"><div><strong>Texto y hashtags</strong><p>Escríbelos tú o utiliza una propuesta de IA y revísala.</p></div><button type="button" onClick={() => void generate()} disabled={generating || busy}>{generating ? 'Generando…' : '✦ Sugerir con IA'}</button></div>
      <label>Descripción<textarea rows={6} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      <label>Hashtags<textarea rows={2} value={hashtags} onChange={(event) => setHashtags(event.target.value)} placeholder="#comunicación #oratoria" /></label>
      <small>{[description.trim(), hashtags.trim()].filter(Boolean).join('\n\n').length}/2200 caracteres en total</small>
      <div className="today-editor__schedule"><h3>Fecha y hora previstas</h3><div><label>Fecha<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label><label>Hora<input type="time" required value={time} onChange={(event) => setTime(event.target.value)} /></label><label>Formato para el análisis<select value={format} onChange={(event) => setFormat(event.target.value)}><option value="image">Imagen</option><option value="reel">Reel</option><option value="story">Historia</option><option value="video">Vídeo</option></select></label></div><p>Zona horaria: {zone}. El formato solo se usa para calcular la sugerencia.</p>
        {historyLoading ? <p>Cargando datos para sugerir una hora…</p> : historyError ? <p>No se pudo consultar el historial. Puedes elegir una hora manualmente.</p> : suggestion ? <p>Hora sugerida: <strong>{suggestion.time}</strong> · media de interacciones por visualización de {suggestion.count} publicaciones de este formato y día en esa franja ({suggestion.total} analizadas). Es orientativa. <button type="button" onClick={() => setTime(suggestion.time)}>Usar hora</button></p> : <p>Aún no hay suficientes publicaciones de este formato y día para recomendar una hora fiable. Elígela manualmente.</p>}
      </div>
      {message && <p className="today-editor__message" role="status">{message}</p>}
      <p className="today-editor__notice">Al cambiar el contenido o la fecha tendrás que volver a autorizar la publicación.</p>
      <div className="today-editor__actions"><button type="button" onClick={closeEditor} disabled={busy || generating}>Cancelar</button><button type="submit" disabled={busy || generating}>{busy ? 'Guardando…' : 'Guardar y programar en RADAR'}</button></div>
    </form>
  </Modal></div>
}
