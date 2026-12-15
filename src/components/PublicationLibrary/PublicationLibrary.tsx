import { memo, useEffect, useRef, useState } from 'react'
import type { PublicationRecord } from '../../types/publication'
import { PostSummary, Preview } from '../DashboardPerformance/PostSummary'
import { metricText } from './metrics'
import { loadMedia, type MediaMap } from './media'
import Icon from '../Icon'
import './publication-library.css'

type Props = {
  records: PublicationRecord[]
  hasRecords:boolean
  limit:number
  accountId:string
  onOpen:(item:PublicationRecord) => void
  more:() => void
}

const Result = memo(function Result({record, media, onOpen}: {
  record:PublicationRecord; media?:MediaMap[string]; onOpen:Props['onOpen']
}) {
  const {likes,comments,saves,shares,views,format} = record
  const item = {...record,...media}
  const known = (value:number) => Number.isFinite(value) ? value : null
  const post = {
    ...record, likes:known(likes), comments:known(comments), saves:known(saves), shares:known(shares),
    views:known(views), publishedAt:record.date ? record.date + 'T12:00:00' : null,
    source:record.imported ? 'instagram' as const : 'manual' as const,
    thumbnail:item.thumbnailUrl || (format === 'image' || format === 'carousel' ? item.mediaUrl : null) || null,
  }
  return <article className="pub-result">
    <Preview post={post}/>
    <PostSummary post={post} detail/>
    <div className="pub-totals">
      <span><Icon name="eye" size={16}/> <b>{metricText(views)}</b> vistas</span>
      <span><Icon name="heart" size={16}/> <b>{metricText(likes+comments+saves+shares)}</b> interacciones</span>
      <span><b>{metricText(record.engagement,'%')}</b> engagement</span>
    </div>
    <div className="pub-bottom"><span>{record.imported ? 'Instagram' : record.topic}</span>
      <button onClick={() => onOpen(item)} aria-label={'Ver publicación ' + record.title}>Ver publicación <Icon name="arrow" size={16}/></button>
    </div>
  </article>
})

export default function PublicationLibrary({ records, hasRecords, limit, accountId, onOpen, more }: Props) {
  const sentinel = useRef<HTMLButtonElement>(null)
  const firstNew = useRef<number | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (firstNew.current !== null) {
      grid.current?.children[firstNew.current]?.querySelector('button')?.focus()
      firstNew.current = null
    }
  },[limit])
  const [media,setMedia] = useState<MediaMap>({})
  const [failed,setFailed] = useState(false)
  const [retry,setRetry] = useState(0)
  const visible = records.slice(0,limit)
  const batch = visible.filter(record => record.imported && !media[record.id]).slice(0,24).map(record => record.id).join(',')
  const hasMore = limit < records.length

  useEffect(() => {
    if (!batch) return
    const controller = new AbortController()
    void loadMedia(accountId,batch.split(','),controller.signal).then(result => {
      if (!controller.signal.aborted) {
        setMedia(previous => ({...previous,...result}))
        setFailed(false)
      }
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  },[batch,accountId,retry])

  useEffect(() => {
    const button = sentinel.current
    if (!button || !hasMore || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.boundingClientRect.top >= 0 && button.getClientRects().length && document.activeElement !== button && document.activeElement?.id !== 'rendimiento') {
        observer.disconnect()
        more()
      }
    }, {rootMargin:'240px'})
    observer.observe(button)
    return () => observer.disconnect()
  },[hasMore,limit,more,records])

  if (!records.length) return <p className="rr-empty">{hasRecords ? 'Ninguna publicación coincide con estos filtros.' : 'Aún no hay publicaciones registradas.'}</p>
  return <>
    <div className="pub-results" ref={grid}>
      {visible.map(record => <Result key={record.id} record={record} media={media[record.id]} onOpen={onOpen}/>)}
    </div>
    {batch && failed && <p role="alert">No se pudieron cargar las miniaturas. <button onClick={() => {
      setFailed(false)
      setRetry(value => value + 1)
    }}>Reintentar</button></p>}
    {hasMore ? <button className="pub-more" ref={sentinel} onClick={() => {
      firstNew.current = limit
      more()
    }}>Cargar más publicaciones</button>
      : <small className="pub-end">Fin de los resultados · {records.length}</small>}
  </>
}
