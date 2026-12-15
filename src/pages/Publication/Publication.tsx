import { useEffect, useMemo, useState } from 'react'
import Header from '../../components/Header/Header'
import PublicationFilters from '../../components/PublicationFilters/PublicationFilters'
import PublicationInsights from '../../components/PublicationInsights/PublicationInsights'
import PublicationLibrary from '../../components/PublicationLibrary/PublicationLibrary'
import PublicationMetricGrid from '../../components/PublicationMetricGrid/PublicationMetricGrid'
import PublicationRankings from '../../components/PublicationRankings/PublicationRankings'
import ContentStudio from '../../components/ContentStudio/ContentStudio'
import DailyProposals from '../../components/DailyProposals/DailyProposals'
import EditorialAgenda from '../../components/EditorialAgenda/EditorialAgenda'
import Sidebar from '../../components/Sidebar/Sidebar'
import { createPublicationRecord, filterAndSortPublications } from '../../lib/publicationAnalytics'
import { loadPublicationRecords, savePublicationRecords } from '../../lib/publicationStorage'
import type { PublicationFiltersState, PublicationFormat, PublicationRecordInput } from '../../types/publication'
import { useAccount } from '../../context/AccountContext'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import type { PublicationRecord } from '../../types/publication'
import './Publication.css'

type ImportedPublication = { id:string; title:string | null; caption:string | null; published_at:string | null; published_time:string | null; media_type:PublicationFormat; views:number | null; likes:number | null; comments:number | null; saves:number | null; shares:number | null; media_url?:string | null; thumbnail_url?:string | null }

function PublicationPage() {
  const { selectedAccount } = useAccount()
  const [revision, refresh] = useState(0)
  const [records, setRecords] = useState(() => loadPublicationRecords(selectedAccount.id))
  const [filters, setFilters] = useState<PublicationFiltersState>({ format: 'all', period: 'all', topic: 'all', sort: 'recent' })
  const filteredRecords = useMemo(() => filterAndSortPublications(records, filters), [records, filters])

  useEffect(() => {
    const synced = (e: Event) => { if ((e as CustomEvent).detail?.accountId === selectedAccount.id) refresh(value => value + 1) }
    window.addEventListener('radar:sync-complete', synced)
    return () => window.removeEventListener('radar:sync-complete', synced)
  }, [selectedAccount.id])

  useEffect(() => {
    let isCurrentAccount = true
    const localRecords = loadPublicationRecords(selectedAccount.id)

    if (selectedAccount.source === 'demo') {
      return () => { isCurrentAccount = false }
    }

    const loadImportedRecords = async () => {
      try {
        await ensureDemoSession()
        const fields = 'id, title, caption, published_at, published_time, media_type, views, likes, comments, saves, shares'
        const result = await supabase.from('media_metrics').select(`${fields}, media_url, thumbnail_url`).eq('account_id', selectedAccount.id).order('published_at', { ascending: false })
        let data = result.data as unknown as ImportedPublication[] | null
        if (result.error && (result.error.code === '42703' || result.error.code === 'PGRST204')) {
          const legacy = await supabase.from('media_metrics').select(fields).eq('account_id', selectedAccount.id).order('published_at', { ascending: false })
          if (legacy.error) throw legacy.error
          data = legacy.data as unknown as ImportedPublication[] | null
        } else if (result.error) throw result.error
        const importedRecords: PublicationRecord[] = (data ?? []).map((record) => {
          const publishedAt = record.published_at ? new Date(record.published_at) : null
          const views = record.views ?? 0
          const likes = record.likes ?? 0
          const comments = record.comments ?? 0
          const saves = record.saves ?? 0
          const shares = record.shares ?? 0
          return {
            id: record.id,
            title: record.title || record.caption?.split('\n')[0] || 'Publicación de Instagram',
            date: publishedAt?.toISOString().slice(0, 10) ?? '',
            time: record.published_time?.slice(0, 5) ?? publishedAt?.toISOString().slice(11, 16) ?? '',
            format: record.media_type,
            topic: 'Instagram',
            views,
            likes,
            comments,
            saves,
            shares,
            engagement: views > 0 ? ((likes + comments + saves + shares) / views) * 100 : 0,
            mediaUrl: record.media_url ?? null,
            thumbnailUrl: record.thumbnail_url ?? null,
          }
        })

        if (isCurrentAccount) setRecords([...importedRecords, ...localRecords])
      } catch {
        if (isCurrentAccount) setRecords(localRecords)
      }
    }

    void loadImportedRecords()
    return () => { isCurrentAccount = false }
  }, [selectedAccount.id, selectedAccount.source, revision])

  const saveRecord = (publication: PublicationRecordInput) => {
    const created = createPublicationRecord(publication)
    savePublicationRecords(selectedAccount.id, [...loadPublicationRecords(selectedAccount.id), created])
    setRecords(currentRecords => [...currentRecords, created].sort((a,b) => a.date.localeCompare(b.date)))
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="dashboard-shell">
        <Header title="Publicaciones" />
        <main className="dashboard-content publication-page">
          <section className="dashboard-intro" aria-labelledby="publication-title">
            <h1 id="publication-title">Analiza qué funciona y qué publicar ahora.</h1>
            <p>Consulta el rendimiento de tu contenido, compara formatos y prepara decisiones basadas en datos.</p>
          </section>
          <EditorialAgenda account={selectedAccount} mode="today" />
          <PublicationRankings key={selectedAccount.id} records={filteredRecords} />
          <PublicationInsights records={filteredRecords} />
          <DailyProposals key={selectedAccount.id} account={selectedAccount} />
          <ContentStudio key={selectedAccount.id} account={selectedAccount} />
          <PublicationMetricGrid records={filteredRecords} />
          <PublicationFilters filters={filters} records={records} onChange={setFilters} onSave={saveRecord} />
          <PublicationLibrary records={filteredRecords} />
        </main>
      </div>
    </div>
  )
}

export default PublicationPage
