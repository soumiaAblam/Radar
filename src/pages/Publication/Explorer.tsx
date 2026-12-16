import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState, useCallback } from 'react'
import { useAccount } from '../../context/AccountContext'
import { PublicationPreview } from '../../components/PublicationRankings/PublicationRankings'
import { loadMedia } from '../../components/PublicationLibrary/media'
import PublicationFilters from '../../components/PublicationFilters/PublicationFilters'
import PublicationInsights from '../../components/PublicationInsights/PublicationInsights'
import PublicationLibrary from '../../components/PublicationLibrary/PublicationLibrary'
import PublicationRankings from '../../components/PublicationRankings/PublicationRankings'
import { calculateEngagement, createPublicationRecord, filterAndSortPublications } from '../../lib/publicationAnalytics'
import { loadPublicationRecords, savePublicationRecords } from '../../lib/publicationStorage'
import type { PublicationFiltersState, PublicationFormat, PublicationRecordInput } from '../../types/publication'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import type { PublicationRecord } from '../../types/publication'
type ImportedPublication = { id:string; title:string | null; unavailable_metrics?:string[]; published_at:string | null; published_time:string | null; media_type:PublicationFormat; views:number | null; likes:number | null; comments:number | null; saves:number | null; shares:number | null }


function manualRecords(id:string) {
  return loadPublicationRecords(id).map(item => ({
    ...item, engagement: item.views > 0 ? calculateEngagement(item) : NaN,
  }))
}

const pageSize = 24

export default function Explorer({active, visited}: {active:number; visited:number[]}) {
  const { selectedAccount } = useAccount()
  const [limit, setLimit] = useState(0)
  const [loading, setLoading] = useState(selectedAccount.source === 'instagram')
  const [error,setError] = useState('')
  const [preview,setPreview] = useState<PublicationRecord | null>(null)
  const [previewError,setPreviewError] = useState(false)
  const open = useCallback((record: PublicationRecord) => {
    setPreviewError(false)
    setPreview(record)
  }, [])
  useEffect(() => {
    if (!preview?.imported || preview.mediaUrl !== undefined) return
    const controller = new AbortController()
    void loadMedia(selectedAccount.id, [preview.id], controller.signal).then(result => {
      if (!controller.signal.aborted) setPreview({ ...preview, mediaUrl:null, ...result[preview.id] })
    }).catch(() => { if (!controller.signal.aborted) setPreviewError(true) })
    return () => controller.abort()
  },[selectedAccount.id,preview])
  const [revision, refresh] = useState(0)
  const [records, setRecords] = useState(() => manualRecords(selectedAccount.id))
  const [filters, setFilters] = useState<PublicationFiltersState>({ format: 'all', period: 'all', topic: 'all', sort: 'recent' })
  const filteredRecords = useMemo(() => filterAndSortPublications(records, filters), [records, filters])

  const reload = useCallback(() => {
    setError('')
    setLoading(true)
    setLimit(0)
    refresh(value => value + 1)
  }, [])
  useEffect(() => {
    const synced = (e: Event) => { if ((e as CustomEvent).detail?.accountId === selectedAccount.id && selectedAccount.source === 'instagram') reload() }
    window.addEventListener('radar:sync-complete', synced)
    return () => window.removeEventListener('radar:sync-complete', synced)
  }, [selectedAccount.id, selectedAccount.source, reload])

  useEffect(() => {
    let isCurrentAccount = true
    const controller = new AbortController()

    if (selectedAccount.source === 'demo') {
      return () => { isCurrentAccount = false; controller.abort() }
    }

    // El índice paginado permite filtrar todo el historial. Las URL se piden por lote al mostrar tarjetas.
    const loadImportedRecords = async () => {
      try {
        await ensureDemoSession()
        const fields = 'id,title,published_at,published_time,media_type,views,likes,comments,saves,shares'
        let select = fields + ',unavailable_metrics'
        const data: ImportedPublication[] = []
        while (isCurrentAccount) {
          const result = await supabase.from('media_metrics').select(select,{count:'exact'})
            .eq('account_id',selectedAccount.id).order('published_at',{ascending:false}).order('id')
            .range(data.length,data.length+499).abortSignal(controller.signal)
          if (result.error) {
            if (select !== fields && ['42703','PGRST204'].includes(result.error.code)) {
              select = fields
              continue
            }
            throw result.error
          }
          if (!result.data.length) break
          data.push(...result.data as unknown as ImportedPublication[])
          if (result.count !== null && data.length >= result.count) break
        }
        const importedRecords: PublicationRecord[] = data.map((record) => {
          const publishedAt = record.published_at ? new Date(record.published_at) : null
          const value = (key: 'views'|'likes'|'comments'|'saves'|'shares') =>
            record.unavailable_metrics?.includes(key) ? NaN : record[key] ?? NaN
          const views = value('views'), likes = value('likes'), comments = value('comments')
          const saves = value('saves'), shares = value('shares')
          return {
            id: record.id,
            title: record.title || 'Publicación de Instagram',
            date: publishedAt?.toISOString().slice(0, 10) ?? '',
            time: record.published_time?.slice(0, 5) ?? publishedAt?.toISOString().slice(11, 16) ?? '',
            format: record.media_type,
            topic: 'Instagram',
            views,
            likes,
            comments,
            saves,
            shares,
            engagement: views > 0 ? calculateEngagement({ views, likes, comments, saves, shares }) : NaN,
            imported:true,
          }
        })

        if (isCurrentAccount) {
          const all = [...importedRecords, ...manualRecords(selectedAccount.id)]
          setRecords([...new Map(all.map(item => [item.id,item])).values()])
        }
      } catch {
        if (isCurrentAccount) setError('No se pudieron cargar las publicaciones de Instagram.')
      } finally {
        if (isCurrentAccount) setLoading(false)
      }
    }

    void loadImportedRecords()
    return () => { isCurrentAccount = false; controller.abort() }
  }, [selectedAccount.id, selectedAccount.source, revision])

  const saveRecord = (publication: PublicationRecordInput) => {
    setLimit(0)
    const created = createPublicationRecord(publication)
    savePublicationRecords(selectedAccount.id, [...loadPublicationRecords(selectedAccount.id), created])
    setRecords(currentRecords => [...currentRecords, created.views > 0 ? created : {...created,engagement:NaN}].sort((a,b) => a.date.localeCompare(b.date)))
  }


  const more = useCallback(() => setLimit(count => count + pageSize), [])
  const shown = Math.min(limit,filteredRecords.length)
  return <>
    <div role="tabpanel" id="pub-panel-0" aria-labelledby="pub-tab-0" hidden={active !== 0}>
      {visited.includes(0) && (loading ? <p role="status"><span className="aud-spinner"/> Cargando publicaciones…</p>
        : <>
          {error && <p role="alert">{error} <button onClick={reload}>Reintentar</button></p>}
          {records.length ? <>
            <PublicationRankings records={records} account={selectedAccount.id} onOpen={open}/>
            <PublicationInsights records={records} onOpen={open}/>
          </> : !error && <p className="rr-empty"><Link to="#explorar">Añade una publicación en Explora</Link> o sincroniza tu cuenta para analizar el rendimiento.</p>}
        </>)}
    </div>
    <div role="tabpanel" id="pub-panel-1" aria-labelledby="pub-tab-1" hidden={active !== 1}>
      {visited.includes(1) && <>
        <PublicationFilters records={records} filters={filters} onSave={saveRecord} onChange={next => {
          setLimit(0)
          setFilters(next)
        }} filtered={filteredRecords} count={shown} loading={loading}/>
        {error && <p role="alert">{error} <button onClick={reload}>Reintentar</button></p>}
        {!loading && <PublicationLibrary records={filteredRecords} hasRecords={!!records.length} limit={shown}
          pageSize={pageSize} active={active === 1} accountId={selectedAccount.id} onOpen={open} more={more} />}
      </>}
    </div>
    {preview && <PublicationPreview key={preview.id} record={preview} onClose={() => setPreview(null)} loading={preview.imported && preview.mediaUrl === undefined && !previewError}/>}
  </>
}
