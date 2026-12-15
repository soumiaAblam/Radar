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
  pageSize:number
  active:boolean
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

export default function PublicationLibrary({ records, hasRecords, limit, pageSize, active, accountId, onOpen, more }: Props) {
  const sentinel = useRef<HTMLButtonElement>(null)
  const firstNew = useRef<{records:PublicationRecord[]; index:number} | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (firstNew.current?.records === records && limit > firstNew.current.index) {
      grid.current?.children[firstNew.current.index]?.querySelector('button')?.focus()
      firstNew.current = null
    }
  },[limit,records])
  const [media,setMedia] = useState<MediaMap>({})
  const [request,setRequest] = useState<{records:PublicationRecord[]; failed:boolean} | null>(null)
  const visible = records.slice(0,limit)
  const hasMore = limit < records.length
  const failed = request?.records === records && request.failed
  const pending = hasMore && !failed && (!limit || request?.records === records)

  useEffect(() => {
    if (!pending || !active) return
    const controller = new AbortController()
    const ids = records.slice(limit,limit + pageSize).filter(row => row.imported && !media[row.id]).map(row => row.id)
    // Incorpora el lote y sus miniaturas juntos sin desmontar los resultados anteriores.
    const frame = requestAnimationFrame(async () => {
      try {
        const result = ids.length ? await loadMedia(accountId,ids,controller.signal) : null
        if (controller.signal.aborted) return
        if (result) setMedia(previous => ({...previous,...result}))
        setRequest(null)
        more()
      } catch {
        if (!controller.signal.aborted) setRequest({records,failed:true})
      }
    })
    return () => { cancelAnimationFrame(frame); controller.abort() }
  },[pending,active,records,limit,pageSize,media,accountId,more])

  useEffect(() => {
    const button = sentinel.current
    if (!button || !active || pending || failed || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && button.getClientRects().length && document.activeElement !== button) {
        observer.disconnect()
        setRequest({records,failed:false})
      }
    }, {rootMargin:'0px 0px 360px'})
    observer.observe(button)
    return () => observer.disconnect()
  },[active,pending,failed,limit,records])

  if (!records.length) return <p className="rr-empty">{hasRecords ? 'Ninguna publicación coincide con estos filtros.' : 'Aún no hay publicaciones registradas.'}</p>
  return <>
    <div className="pub-results" ref={grid}>
      {visible.map(record => <Result key={record.id} record={record} media={media[record.id]} onOpen={onOpen}/>)}
    </div>
    {pending ? <span className="pub-progress" role="status"><span className="aud-spinner" aria-hidden="true"/>
      {limit ? 'Cargando más publicaciones…' : 'Preparando publicaciones…'}</span>
      : failed ? <div className="pub-progress" role="alert">No se pudo preparar el lote.
        <button className="pub-more" onClick={() => setRequest({records,failed:false})}>Reintentar</button></div>
      : hasMore ? <button className="pub-more" ref={sentinel} onClick={() => {
        firstNew.current = {records,index:limit}
        setRequest({records,failed:false})
      }}>Cargar más publicaciones</button>
      : <small className="pub-end">Fin de los resultados · {records.length}</small>}
  </>
}
