import Icon from '../../components/Icon'
import { useEffect, useRef, useState } from 'react'
import type { PublicationRecord } from '../../types/publication'
import './publication-rankings.css'

const rankings = [
  { title: 'Mejores reels', detail: 'Ordenados por visualizaciones' },
  { title: 'Mejores carruseles', detail: 'Ordenados por guardados' },
  { title: 'Oportunidades de mejora', detail: 'Publicaciones con menor rendimiento' },
]

type PublicationRankingsProps = { records: PublicationRecord[] }

function safeMediaUrl(value?:string | null) {
  if (!value) return null
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null } catch { return null }
}

function PublicationPreview({ record, onClose }: { record:PublicationRecord; onClose:() => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [failed, setFailed] = useState(false), [imageFailed, setImageFailed] = useState(false)
  const media = safeMediaUrl(record.mediaUrl), thumb = safeMediaUrl(record.thumbnailUrl)
  const isVideo = record.format === 'reel' || record.format === 'story'
  const image = (isVideo ? thumb : media || thumb)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="publication-preview" aria-labelledby="publication-preview-title" onClose={onClose} onClick={(event) => { const bounds = event.currentTarget.getBoundingClientRect()
      if (event.target === event.currentTarget && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) event.currentTarget.close() }}>
    <div className="publication-preview__header"><div><span>VISTA DE PUBLICACIÓN</span><h2 id="publication-preview-title">{record.title}</h2></div><button type="button" aria-label="Cerrar vista previa" onClick={() => dialog.current?.close()}>×</button></div>
    <div className="publication-preview__visual">{isVideo && media && !failed ? <video src={media} poster={thumb || undefined} controls playsInline preload="metadata" onError={() => setFailed(true)}>Tu navegador no puede reproducir este vídeo.</video> : image && !imageFailed ? <img src={image} alt={`Vista previa de ${record.title}`} referrerPolicy="no-referrer" onError={() => setImageFailed(true)} /> : <div className="publication-preview__empty"><span aria-hidden="true">▷</span><strong>Vista previa no disponible</strong><p>El archivo no está disponible o no se guardó con esta publicación.</p></div>}</div>
    {isVideo && (!media || failed) && thumb && !imageFailed && <p className="publication-preview__note">Se muestra la miniatura porque el vídeo no está disponible para reproducir.</p>}
    {record.format === 'carousel' && image && !imageFailed && <p className="publication-preview__note">Se muestra la imagen disponible del carrusel.</p>}
    <div className="publication-preview__details"><span>{record.date || 'Sin fecha'}</span><span>{record.views.toLocaleString('es-ES')} visualizaciones</span><span>{record.saves.toLocaleString('es-ES')} guardados</span><span>{record.engagement.toFixed(1)}% engagement</span></div>
    <p className="publication-preview__note">Las vistas dependen del archivo sincronizado y pueden dejar de estar disponibles.</p>
  </dialog>
}

function PublicationRankings({ records }: PublicationRankingsProps) {
  const [preview, setPreview] = useState<PublicationRecord | null>(null)
  const getRanking = (format: PublicationRecord['format'], metric: 'views' | 'saves') => records.filter((record) => record.format === format).sort((first, second) => second[metric] - first[metric]).slice(0, 3)
  const reelRanking = getRanking('reel', 'views')
  const carouselRanking = getRanking('carousel', 'saves')
  const lowestRanking = [...records].sort((first, second) => first.engagement - second.engagement).slice(0, 3)
  const recordLists = [reelRanking, carouselRanking, lowestRanking]

  return (
    <section className="publication-rankings" aria-labelledby="publication-rankings-title">
      <header><div><h2 id="publication-rankings-title">Rendimiento por formato</h2><p>Descubre qué contenido destaca y dónde mejorar</p></div><span className="publication-rankings__header-icon" aria-hidden="true"><Icon name="sparkle"/></span></header>
      <div className="publication-rankings__grid">
        {rankings.map((ranking, index) => <article className={`publication-rankings__card publication-rankings__card--${index}`} key={ranking.title}>
          <div className="publication-rankings__card-head"><span className="publication-rankings__icon" aria-hidden="true"><Icon name={index === 0 ? 'video' : index === 1 ? 'carousel' : 'trend'}/></span><div><h3>{ranking.title}</h3><p>{ranking.detail}</p></div></div>
          {recordLists[index].length ? <ol>{recordLists[index].map((record, position) => <li key={record.id} style={{ animationDelay: `${position * .1 + index * .12}s` }}><button type="button" className="publication-rankings__entry" onClick={() => setPreview(record)} aria-label={`Ver publicación: ${record.title}`}><span className="publication-rankings__position" aria-hidden="true">{position + 1}</span><span className="publication-rankings__title">{record.title}</span><b>{index === 0 ? record.views.toLocaleString('es-ES') : index === 1 ? record.saves.toLocaleString('es-ES') : `${record.engagement.toFixed(1)}%`}</b><span className="publication-rankings__open" aria-hidden="true"><Icon name="arrow"/></span></button></li>)}</ol> : <p className="publication-rankings__empty">Se mostrará al disponer de publicaciones.</p>}
        </article>)}
      </div>
      {preview && <PublicationPreview key={preview.id} record={preview} onClose={() => setPreview(null)} />}
    </section>
  )
}

export default PublicationRankings
