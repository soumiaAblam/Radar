import { Preview } from '../DashboardPerformance/PostSummary'
import { loadMedia, type MediaMap } from '../PublicationLibrary/media'
import { publicationRanking } from '../../lib/publicationAnalytics'
import { metricText } from '../PublicationLibrary/metrics'
import Icon from '../../components/Icon'
import { memo, useMemo, useEffect, useRef, useState } from 'react'
import type { PublicationRecord } from '../../types/publication'
import './publication-rankings.css'

const rankings = [
  { title: 'Mejores reels', detail: 'Más visualizaciones' },
  { title: 'Mejores carruseles', detail: 'Más guardados' },
  { title: 'Oportunidades de mejora', detail: 'Primero, las de menor engagement' },
]

type PublicationRankingsProps = { account:string; records: PublicationRecord[]; onOpen: (record: PublicationRecord) => void }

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

const metrics = ['views','saves','engagement'] as const
const labels = ['Visualizaciones','Guardados','Engagement']
const icons = ['eye','save','heart'] as const
const formats = {reel:'Reel',carousel:'Carrusel',image:'Imagen',story:'Historia'}

function PublicationRankings({ records, account, onOpen }: PublicationRankingsProps) {
  const groups = useMemo(() => metrics.map(metric => publicationRanking(records,metric)),[records])
  const [media,setMedia] = useState<MediaMap>({})
  useEffect(() => {
    const ids = [...new Set(groups.flat().filter(({record}) => record.imported).map(({record}) => record.id))]
    if (!ids.length) return
    const controller = new AbortController()
    void loadMedia(account,ids,controller.signal).then(result => {
      if (!controller.signal.aborted) setMedia(result)
    }).catch(() => { /* Conserva el icono. Al abrir la publicación se reintenta la descarga. */ })
    return () => controller.abort()
  },[groups,account])

  return <section className="publication-rankings" aria-label="Rendimiento por formato">
    {rankings.map(({title,detail}, index) => {
      const metric = metrics[index]
      const ranking = groups[index]
      const opportunity = metric === 'engagement'
      return <section key={metric} className={'pub-ranking by-' + metric}>
        <header><Icon name={index === 0 ? 'video' : opportunity ? 'target' : 'carousel'} size={25}/>
          <h2>{title}</h2><p>{detail}</p>
        </header>
        <div className="pub-podium">
          {ranking.map(({record,rank}) => {
            const item = {...record,...media[record.id]}
            const thumbnail = safeMediaUrl(item.thumbnailUrl) ||
              (item.format === 'image' || item.format === 'carousel' ? safeMediaUrl(item.mediaUrl) : null)
            return <button type="button" className={'place-' + rank} key={record.id} onClick={() => onOpen(item)}>
              <span className="podium"><strong><span className="sr-only">{opportunity ? 'Prioridad ' : 'Puesto '}</span>{rank}</strong>
                {rank === 1 && <Icon name={opportunity ? 'target' : 'trophy'} size={20}/>}</span>
              <Preview post={{format:item.format,thumbnail}}/>
              <span className="rank-text" title={item.title}><span className="sr-only">{formats[item.format]} · </span>{item.title}</span>
              <span className="rank-value"><Icon name={icons[index]} size={20}/><b>{metricText(item[metric], opportunity ? ' %' : '')}</b></span>
              <span className="rank-label">{labels[index]}</span>
            </button>
          })}
        </div>
        {!ranking.length && <div className="ranking-hint">
          <Icon name={opportunity ? 'target' : index === 0 ? 'video' : 'carousel'} size={32}/>
          <p>{opportunity ? 'El engagement se calcula en publicaciones con visualizaciones.'
            : index === 0 ? 'Aquí aparecerán los reels con datos de visualizaciones.'
            : 'Aquí aparecerán los carruseles con datos de guardados.'}</p>
        </div>}
      </section>
    })}
  </section>
}

export default memo(PublicationRankings)
