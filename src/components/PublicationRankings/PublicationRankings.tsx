import { publicationRanking } from '../../lib/publicationAnalytics'
import { metricText } from '../PublicationLibrary/metrics'
import Icon from '../../components/Icon'
import { memo, useEffect, useRef, useState } from 'react'
import type { PublicationRecord } from '../../types/publication'
import './publication-rankings.css'

const rankings = [
  { title: 'Mejores reels', detail: 'Ordenados por visualizaciones' },
  { title: 'Mejores carruseles', detail: 'Ordenados por guardados' },
  { title: 'Oportunidades de mejora', detail: 'Menor engagement entre las publicaciones con visualizaciones' },
]

type PublicationRankingsProps = { records: PublicationRecord[]; onOpen: (record: PublicationRecord) => void }

function safeMediaUrl(value?:string | null) {
  if (!value) return null
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null } catch { return null }
}

export function PublicationPreview({ record, onClose, loading }: { loading?:boolean; record:PublicationRecord; onClose:() => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [failed, setFailed] = useState(false), [imageFailed, setImageFailed] = useState(false)
  const media = safeMediaUrl(record.mediaUrl), thumb = safeMediaUrl(record.thumbnailUrl)
  const isVideo = record.format === 'reel' || record.format === 'story'
  const image = (isVideo ? thumb : media || thumb)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="publication-preview" aria-labelledby="publication-preview-title" onClose={onClose} onClick={(event) => { const bounds = event.currentTarget.getBoundingClientRect()
      if (event.target === event.currentTarget && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) event.currentTarget.close() }}>
    <div className="publication-preview__header"><div><span>VISTA DE PUBLICACIÓN</span><h2 id="publication-preview-title">{record.title}</h2></div><button type="button" aria-label="Cerrar vista previa" onClick={() => dialog.current?.close()}>×</button></div>
    <div className="publication-preview__visual">{loading ? <p role="status">Cargando vista previa…</p> : isVideo && media && !failed ? <video src={media} poster={thumb || undefined} controls playsInline preload="metadata" onError={() => setFailed(true)}>Tu navegador no puede reproducir este vídeo.</video> : image && !imageFailed ? <img src={image} alt={`Vista previa de ${record.title}`} referrerPolicy="no-referrer" onError={() => setImageFailed(true)} /> : <div className="publication-preview__empty"><span aria-hidden="true">▷</span><strong>Vista previa no disponible</strong><p>El archivo no está disponible o no se guardó con esta publicación.</p></div>}</div>
    {isVideo && (!media || failed) && thumb && !imageFailed && <p className="publication-preview__note">Se muestra la miniatura porque el vídeo no está disponible para reproducir.</p>}
    {record.format === 'carousel' && image && !imageFailed && <p className="publication-preview__note">Se muestra la imagen disponible del carrusel.</p>}
    <div className="publication-preview__details"><span>{record.date || 'Sin fecha'}</span><span>{metricText(record.views)} visualizaciones</span><span>{metricText(record.saves)} guardados</span><span>{metricText(record.engagement, '%')} engagement</span></div>
    <p className="publication-preview__note">Las vistas dependen del archivo sincronizado y pueden dejar de estar disponibles.</p>
  </dialog>
}

function PublicationRankings({ records, onOpen }: PublicationRankingsProps) {
  const metrics = ['views','saves','engagement'] as const
  return <section className="publication-rankings" id="rendimiento" tabIndex={-1}>
    <h2>Rendimiento por formato</h2>
    {rankings.map(({title,detail}, index) => {
      const metric = metrics[index]
      const ranking = publicationRanking(records, metric)
      const opportunity = metric === 'engagement'
      return <section key={metric} className="pub-ranking">
        <h3><Icon name={index === 0 ? 'video' : opportunity ? 'target' : 'carousel'}/>{title}</h3>
        <p>{detail}</p>
        <div className="pub-podium">
          {ranking.map(({record,rank}) =>
            <button type="button" className={opportunity ? 'improve' : 'place-' + rank} key={record.id} onClick={() => onOpen(record)}>
              <span className="podium"><strong>{rank}</strong>{rank === 1 && !opportunity && <Icon name="trophy" size={23}/>}</span>
              <span className="rank-text">{record.title}</span>
              <b>{metricText(record[metric], opportunity ? '%' : '')} {['vistas','guardados','engagement'][index]}</b>
              <Icon name="arrow" size={16}/>
            </button>)}
        </div>
        {!ranking.length && <small>Sin publicaciones con esta métrica.</small>}
      </section>
    })}
  </section>
}

export default memo(PublicationRankings)
