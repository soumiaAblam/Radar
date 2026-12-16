import Icon from '../../components/Icon'
import { useEffect, useState } from 'react'
import AudienceAI from '../../components/AudienceAI/AudienceAI'
import AudienceReal, { type AudiencePost } from '../../components/AudienceReal/AudienceReal'
import AudienceStrategy from '../../components/AudienceStrategy/AudienceStrategy'
import Header from '../../components/Header/Header'
import Sidebar from '../../components/Sidebar/Sidebar'
import { useAccount } from '../../context/AccountContext'
import { loadAudienceMetrics, saveAudienceMetrics } from '../../lib/audienceStorage'
import { loadAudienceProfile, saveAudienceProfile, type AudienceProfile } from '../../lib/audienceStrategy'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import type { AudienceMetrics } from '../../types/audience'
import { useLocation, useNavigate } from 'react-router-dom'
import './Audience.css'
import './workspace.css'

const tabs = [
  { id: 'target', icon: 'target', title: 'Define tu público', hint: '¿A quién quieres llegar?' },
  { id: 'real', icon: 'users', title: 'Conoce tu comunidad', hint: 'Revisa los datos disponibles' },
  { id: 'ai', icon: 'sparkle', title: 'Descubre qué hacer', hint: 'Compara y analiza con IA' },
] as const

function AudiencePage() {
  const { selectedAccount } = useAccount()
  return <div className="dashboard-layout"><Sidebar /><div className="dashboard-shell"><Header title="Audiencia" showPeriod={false} /><AudienceContent key={selectedAccount.id} /></div></div>
}

function AudienceContent() {
  const { selectedAccount } = useAccount()
  const location = useLocation()
  const navigate = useNavigate()
  const currentTab = Math.max(0, tabs.findIndex(tab => location.hash === '#aud-' + tab.id + '-title'))
  function selectTab(index: number) {
    const id = tabs[index].id
    document.getElementById('tab-' + id)?.focus({ preventScroll: true })
    navigate({ search: location.search, hash: '#aud-' + id + '-title' }, { preventScrollReset: true })
  }
  const [records, setRecords] = useState<AudienceMetrics[]>(() => loadAudienceMetrics(selectedAccount.id).sort((a, b) => a.date.localeCompare(b.date)))
  const [profile, setProfile] = useState<AudienceProfile>(() => loadAudienceProfile(selectedAccount.id))
  const [posts, setPosts] = useState<AudiencePost[]>([])
  const [revision, retry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let version = 0
    const load = async () => {
      const current = ++version
      if (selectedAccount.source !== 'instagram') { setPosts([]); setLoading(false); return }
      setLoading(true); setError('')
      try {
        await ensureDemoSession()
        const fields = 'id,media_type,views,likes,comments,saves,shares'
        const query = (select: string) => supabase.from('media_metrics').select(select).eq('account_id', selectedAccount.id).order('published_at', { ascending: false }).limit(1000)
        let response = await query(fields + ',unavailable_metrics')
        if (response.error && ['42703', 'PGRST204'].includes(response.error.code)) response = await query(fields)
        if (response.error) throw response.error
        const media = response.data as unknown as (AudiencePost & { unavailable_metrics?: string[] })[]
        if (active && current === version) setPosts(media.map(({ unavailable_metrics, ...post }) => {
          for (const key of ['views','likes','comments','saves','shares'] as const) {
            if (unavailable_metrics?.includes(key)) post[key] = null
          }
          return post
        }))
      } catch { if (active && current === version) { setPosts([]); setError('No se han podido cargar las publicaciones. Comprueba la conexión y vuelve a intentarlo.') } }
      finally { if (active && current === version) setLoading(false) }
    }
    void load()
    const onSync = (event: Event) => { if ((event as CustomEvent<{ accountId: string }>).detail?.accountId === selectedAccount.id) void load() }
    window.addEventListener('radar:sync-complete', onSync)
    return () => { active = false; window.removeEventListener('radar:sync-complete', onSync) }
  }, [selectedAccount.id, selectedAccount.source, revision])
  const saveRecord = (metrics: AudienceMetrics) => {
    const next = [...records.filter((record) => record.date !== metrics.date), metrics].sort((a, b) => a.date.localeCompare(b.date))
    saveAudienceMetrics(selectedAccount.id, next); setRecords(next)
  }
  const saveProfile = (next: AudienceProfile) => { saveAudienceProfile(selectedAccount.id, next); setProfile(next) }
  return <main className="dashboard-content audience-page">
    <section className="summary-intro audience-intro" aria-labelledby="audience-title">
      <h1 id="audience-title">Las personas detrás <em>de cada interacción.</em></h1>
      <svg aria-hidden="true" className="aud-target-art" viewBox="5 13 315 178" fill="none"><defs><linearGradient id="aud-target-rim" x1="145" y1="30" x2="290" y2="185" gradientUnits="userSpaceOnUse"><stop stopColor="#8bc2ff" /><stop offset="1" stopColor="#2266c7" /></linearGradient><linearGradient id="aud-arrow-shaft" x1="120" y1="175" x2="224" y2="100" gradientUnits="userSpaceOnUse"><stop stopColor="#68b7ff" /><stop offset="1" stopColor="#174a9d" /></linearGradient></defs><circle cx="225" cy="100" r="83" fill="#e2efff" opacity=".8" /><circle cx="225" cy="100" r="74" stroke="#b4d2f8" strokeDasharray="3 7" /><circle cx="231" cy="108" r="57" fill="#1d5bae" opacity=".13" /><circle cx="225" cy="100" r="58" fill="url(#aud-target-rim)" /><circle cx="225" cy="100" r="49" fill="#f4f9ff" /><circle cx="225" cy="100" r="36" fill="#9fcaff" /><circle cx="225" cy="100" r="25" fill="#f8fbff" /><circle cx="225" cy="100" r="14" fill="#5a9df0" /><circle className="aud-target-art__bullseye" cx="225" cy="100" r="7" fill="#154c9f" /><circle className="aud-target-art__impact" cx="225" cy="100" r="14" stroke="#3687ed" strokeWidth="2" /><g className="aud-target-art__arrow" strokeLinecap="round" strokeLinejoin="round"><path d="M122 177 223 102" stroke="#fff" strokeWidth="9" opacity=".7" /><path d="M122 177 223 102" stroke="url(#aud-arrow-shaft)" strokeWidth="5" /><path d="m208 99 17 1-5 16" fill="#1856ae" stroke="#1856ae" strokeWidth="2" /><path d="m122 177-3-17 14-10 3 17M122 177l18 1 14-10-18-1" fill="#a2ceff" stroke="#2872d1" strokeWidth="2" /></g><path d="M112 48h11m-5.5-5.5v11M300 156h10m-5-5v10" stroke="#78aef0" strokeWidth="2" strokeLinecap="round" /><circle cx="290" cy="42" r="3" fill="#73aaf1" /><circle cx="135" cy="120" r="3" fill="#b1d1fa" /></svg>
    </section>
    <div className="aud-tabs" role="tablist" aria-label="Audiencia">
      {tabs.map(({ id, title, hint, icon }, index) => (
        <button key={id} role="tab" id={'tab-' + id} aria-controls={'panel-' + id}
          aria-selected={currentTab === index} tabIndex={currentTab === index ? 0 : -1}
          onClick={() => selectTab(index)}
          onKeyDown={event => {
            const keys: Record<string, number> = {
              ArrowLeft: (index + tabs.length - 1) % tabs.length,
              ArrowRight: (index + 1) % tabs.length,
              Home: 0, End: tabs.length - 1,
            }
            if (!(event.key in keys)) return
            event.preventDefault()
            selectTab(keys[event.key])
          }}>
          <Icon name={icon} size={24}/>
          <strong>{title}</strong><small>{hint}</small>
        </button>
      ))}
    </div>
    <div id="panel-target" role="tabpanel" aria-labelledby="tab-target" hidden={currentTab !== 0}>
      <AudienceStrategy profile={profile} onSave={saveProfile} account={selectedAccount} latest={records.at(-1)} active={currentTab === 0}/>
    </div>
    <div id="panel-real" role="tabpanel" aria-labelledby="tab-real" hidden={currentTab !== 1}>
      <AudienceReal onRetry={() => retry(value => value + 1)} account={selectedAccount} records={records} onSave={saveRecord} posts={posts} loading={loading} error={error} />
    </div>
    <div id="panel-ai" role="tabpanel" aria-labelledby="tab-ai" hidden={currentTab !== 2} tabIndex={0}>
      <AudienceAI account={selectedAccount} profile={profile} latest={records.at(-1)} posts={posts} />
    </div>
    <footer className="aud-footer"><span>RETORIKA <strong>RADAR</strong></span><span>Conectar empieza por comprender. ✦</span></footer>
  </main>
}

export default AudiencePage
