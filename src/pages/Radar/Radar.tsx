import Icon from '../../components/Icon'
import { ReadingMode } from '../../components/RadarFlipCard/reading'
import { useEffect, useMemo, useState } from 'react'
import Header from '../../components/Header/Header'
import AiRadarDiagnosis from '../../components/AiRadarDiagnosis/AiRadarDiagnosis'
import RadarExperimentPlan from '../../components/RadarExperimentPlan/RadarExperimentPlan'
import RadarOpportunities from '../../components/RadarOpportunities/RadarOpportunities'
import RadarOverview from '../../components/RadarOverview/RadarOverview'
import Sidebar from '../../components/Sidebar/Sidebar'
import { useAccount } from '../../context/AccountContext'
import { calculateEngagement } from '../../lib/publicationAnalytics'
import { createRadarInsights } from '../../lib/radarAnalytics'
import { loadPublicationRecords } from '../../lib/publicationStorage'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import type { PublicationRecord } from '../../types/publication'
import './Radar.css'

function RadarPage() {
  const { selectedAccount } = useAccount()
  const [reading,setReading] = useState(false)
  const [revision, refresh] = useState(0)
  const [loaded,setLoaded] = useState(selectedAccount.source === 'demo' ? 0 : -1)
  const [failed,setFailed] = useState(false)
  const loading = selectedAccount.source !== 'demo' && revision !== loaded
  useEffect(() => {
    const synced = (event: Event) => { if ((event as CustomEvent).detail?.accountId === selectedAccount.id) refresh(value => value + 1) }
    window.addEventListener('radar:sync-complete', synced)
    return () => window.removeEventListener('radar:sync-complete', synced)
  }, [selectedAccount.id])
  const [records, setRecords] = useState<PublicationRecord[]>(() => loadPublicationRecords(selectedAccount.id))

  useEffect(() => {
    const controller = new AbortController()
    const localRecords = loadPublicationRecords(selectedAccount.id)
    if (selectedAccount.source === 'demo') return
    const loadImportedRecords = async () => {
      try {
        await ensureDemoSession()
        const fields = 'id,published_at,published_time,media_type,views,likes,comments,saves,shares'
        let select = fields + ',unavailable_metrics'
        const imported: PublicationRecord[] = []
        while (!controller.signal.aborted) {
          const {data,error,count} = await supabase.from('media_metrics').select(select,{count:'exact'})
            .eq('account_id',selectedAccount.id).order('published_at',{ascending:false}).order('id')
            .range(imported.length,imported.length + 499).abortSignal(controller.signal)
          if (error) {
            if (select !== fields && ['42703','PGRST204'].includes(error.code)) {
              select = fields
              continue
            }
            throw error
          }
          if (!data.length) break
          for (const row of data) {
            const record = row as unknown as {
              id:string; published_at:string | null; published_time:string | null; media_type:PublicationRecord['format']
              unavailable_metrics?:string[]; views:number|null; likes:number|null; comments:number|null; saves:number|null; shares:number|null
            }
            const metric = (key:'views'|'likes'|'comments'|'saves'|'shares') =>
              record.unavailable_metrics?.includes(key) ? NaN : record[key] ?? NaN
            const views = metric('views'), likes = metric('likes'), comments = metric('comments')
            const saves = metric('saves'), shares = metric('shares')
            const stamp = Date.parse(record.published_at ?? '')
            const iso = Number.isFinite(stamp) ? new Date(stamp).toISOString() : ''
            imported.push({
              id:record.id, title:'', imported:true, topic:'Instagram', format:record.media_type,
              date:iso.slice(0,10), time:record.published_time?.slice(0,5) || iso.slice(11,16),
              views, likes, comments, saves, shares,
              engagement:views > 0 ? calculateEngagement({views,likes,comments,saves,shares}) : NaN,
            })
          }
          if (count == null ? data.length < 500 : imported.length >= count) break
        }
        if (!controller.signal.aborted) {
          setRecords([...new Map([...imported,...localRecords].map(record => [record.id,record])).values()])
          setFailed(false)
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      } finally {
        if (!controller.signal.aborted) setLoaded(revision)
      }
    }

    void loadImportedRecords()
    return () => controller.abort()
  }, [selectedAccount.id, selectedAccount.source, revision])

  const insights = useMemo(() => createRadarInsights(records),[records])
  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="dashboard-shell">
        <Header title="Radar" />
        <main className="dashboard-content radar-page">
          <RadarOverview count={records.length} loading={loading} failed={failed} retry={() => refresh(value => value + 1)} />
          <div className="radar-tools">
            <nav aria-label="Ir a una sección de Radar">
              <a href="#ai-radar-title"><Icon name="sparkle"/> Lectura IA</a>
              {!loading && (!failed || records.length > 0) && <>
                <a href="#radar-opportunities-title"><Icon name="trend"/> Señales</a>
                <a href="#radar-experiments-title"><Icon name="target"/> Pruebas</a>
              </>}
            </nav>
            <div role="group" aria-label="Vista de Radar">
              <button aria-pressed={!reading} onClick={() => setReading(false)}><Icon name="grid"/> Tarjetas</button>
              <button aria-pressed={reading} onClick={() => setReading(true)}><Icon name="list"/> Lectura</button>
            </div>
          </div>
          <ReadingMode.Provider value={reading}>
          <AiRadarDiagnosis key={selectedAccount.id + selectedAccount.level} account={selectedAccount} recordsCount={records.length} metricsPending={loading || failed} />
          {!loading && (!failed || records.length > 0) && <>
          <RadarOpportunities opportunities={insights.opportunities} />
          <RadarExperimentPlan experiments={insights.experiments} />
          </>}
          </ReadingMode.Provider>
        </main>
      </div>
    </div>
  )
}

export default RadarPage
