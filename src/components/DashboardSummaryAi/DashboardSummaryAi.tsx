import { useEffect, useMemo, useState } from 'react'
import type { RadarAccount } from '../../context/AccountContext'
import { analysisDataset, type AnalysisPeriod } from '../../lib/dashboardAiAnalysis'
import type { DashboardPost } from '../../lib/dashboardAnalytics'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import type { DailyMetrics } from '../../types/metrics'
import './dashboard-summary-ai.css'

type Finding = { title: string; evidence: string; hypothesis: string }
type Recommendation = { action: string; reason: string; evidence: string; steps: string[]; expected: string; measure: string }
type Analysis = { summary: string; achievements: Finding[]; improvements: Finding[]; opportunities: Finding[]; recommendations: Recommendation[] }
const inFlight = new Map<string, Promise<Analysis>>()
const options: { value: AnalysisPeriod; label: string }[] = [{ value: 'this_week', label: 'Semana actual' }, { value: 'last_week', label: 'Semana anterior' }, { value: '7_days', label: 'Últimos 7 días' }, { value: '30_days', label: 'Últimos 30 días' }, { value: 'this_month', label: 'Mes actual' }, { value: 'last_month', label: 'Mes anterior' }]
const pretty = (date: string | null) => date ? new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)) : 'sin días completos'
function goalsForAccount(id: string) {
  try { const goals: unknown = JSON.parse(localStorage.getItem(`retorika-radar-monthly-goals:${id}`) ?? '[]'); return Array.isArray(goals) ? goals.slice(0, 20).map((g) => ({ title: String(g.title ?? '').slice(0, 100), current: Number(g.current), target: Number(g.target), unit: String(g.unit ?? '').slice(0, 30), due: String(g.due ?? '').slice(0, 10) })) : [] } catch { return [] }
}
function Findings({ title, icon, items }: { title: string; icon: string; items: Finding[] }) {
  return <section className="summary-ai__block"><h3><span aria-hidden="true">{icon}</span>{title}</h3>{items.length ? items.slice(0, 4).map((item, index) => <article key={index}><h4>{item.title}</h4><p><strong>Datos:</strong> {item.evidence || 'Sin evidencia suficiente.'}</p>{item.hypothesis && <p><strong>Hipótesis:</strong> {item.hypothesis}</p>}</article>) : <p>No hay datos suficientes para identificar conclusiones fiables.</p>}</section>
}
export default function DashboardSummaryAi({ account, posts, daily, loading, error }: { account: RadarAccount; posts: DashboardPost[]; daily: DailyMetrics[]; loading: boolean; error: string }) {
  const [period, setPeriod] = useState<AnalysisPeriod>('30_days')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const dataset = useMemo(() => analysisDataset(posts, daily, period), [posts, daily, period])
  useEffect(() => {
    let active = true
    setAnalysis(null); setAiError('')
    if (loading || error || account.source !== 'instagram' || !dataset.selected.count) { setAiLoading(false); return () => { active = false } }
    setAiLoading(true)
    const run = async () => {
      try {
        const body = { accountId: account.id, dataset: { ...dataset, goals: goalsForAccount(account.id) } }
        const requestKey = JSON.stringify(body)
        let pending = inFlight.get(requestKey)
        if (!pending) {
          pending = (async () => {
            await ensureDemoSession()
            const { data, error: failure } = await supabase.functions.invoke('instagram-summary-analysis', { body })
            if (failure) { const details = 'context' in failure && failure.context instanceof Response ? await failure.context.json().catch(() => null) : null; throw new Error(details?.error || 'No se ha podido generar el análisis.') }
            if (!data?.analysis) throw new Error('No se ha recibido un análisis válido.')
            return data.analysis as Analysis
          })()
          inFlight.set(requestKey, pending)
          void pending.then(() => inFlight.delete(requestKey), () => inFlight.delete(requestKey))
        }
        const result = await pending
        if (active) setAnalysis(result)
      } catch (cause) { if (active) setAiError(cause instanceof Error ? cause.message : 'No se ha podido generar el análisis.') }
      finally { if (active) setAiLoading(false) }
    }
    void run()
    return () => { active = false }
  }, [account.id, account.source, dataset, loading, error, attempt])
  const { range, selected, comparable, previous } = dataset
  const max = Math.max(comparable.count, previous.count, 1)
  const variation = range.comparableDays && previous.count > 0 ? Math.round((comparable.count - previous.count) / previous.count * 100) : null
  return <section className="summary-ai premium-panel" aria-labelledby="summary-ai-title">
    <header className="summary-ai__header"><div><span className="summary-ai__icon" aria-hidden="true">✦</span><div><h2 id="summary-ai-title">Análisis IA</h2><p>Una lectura de los datos disponibles de {account.handle}.</p></div></div><label>Período<select value={period} onChange={(event) => setPeriod(event.target.value as AnalysisPeriod)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></header>
    <div className="summary-ai__dates">Período: {pretty(range.start)} – {pretty(range.end)} · Comparación: {pretty(range.previousStart)} – {pretty(range.previousEnd)} {range.comparableDays > 0 && `· ${range.comparableDays} días comparables`}</div>
    <div className="summary-ai__comparison"><div><span>Publicaciones del período</span><strong>{selected.count}</strong></div><div><span>Publicaciones en días comparables</span><strong>{comparable.count} <small>frente a {previous.count}</small></strong>{variation !== null && <small>{variation > 0 ? '+' : ''}{variation}% respecto al período comparable</small>}</div><div className="summary-ai__bars" role="img" aria-label={`Publicaciones en días comparables: ${comparable.count} en el período seleccionado y ${previous.count} en el anterior`}><div><span>Actual</span><i><b style={{ width: `${comparable.count / max * 100}%` }} /></i><strong>{comparable.count}</strong></div><div><span>Anterior</span><i><b style={{ width: `${previous.count / max * 100}%` }} /></i><strong>{previous.count}</strong></div></div></div>
    <div className="summary-ai__metrics" aria-label="Promedios acumulados por publicación de los días comparables">{([{ label: 'Visualizaciones', key: 'viewsPerPost' }, { label: 'Me gusta', key: 'likesPerPost' }, { label: 'Comentarios', key: 'commentsPerPost' }, { label: 'Guardados', key: 'savesPerPost' }, { label: 'Compartidos', key: 'sharesPerPost' }] as const).map(({ label, key }) => <div key={key}><span>{label} / publicación</span><strong>{comparable[key]?.toLocaleString('es-ES') ?? '—'}</strong><small>Anterior: {previous[key]?.toLocaleString('es-ES') ?? '—'}</small></div>)}</div>
    <p className="summary-ai__note">Se excluye el día de hoy por estar incompleto. La comparación usa la misma cantidad de días; puede faltar historial importado. Las métricas son acumuladas por publicación, no actividad diaria, y los contenidos antiguos han tenido más tiempo para obtener resultados. Los objetivos y seguidores son manuales y se guardan en este navegador. El análisis envía a Gemini datos agregados, títulos y objetivos disponibles.</p>
    {loading && <p className="summary-ai__message" role="status">Cargando los datos de la cuenta…</p>}
    {account.source !== 'instagram' && <p className="summary-ai__message">Selecciona una cuenta de Instagram conectada para generar el análisis.</p>}
    {!loading && !error && account.source === 'instagram' && !selected.count && <p className="summary-ai__message">No hay publicaciones disponibles en este período; sincroniza la cuenta o selecciona otro período.</p>}
    {error && <p className="summary-ai__message" role="alert">No se pudo cargar la información sincronizada; no se generará el análisis.</p>}
    {aiLoading && <p className="summary-ai__message" role="status">Analizando los datos disponibles…</p>}
    {aiError && <div className="summary-ai__error" role="alert">{aiError} <button type="button" onClick={() => setAttempt((n) => n + 1)}>Volver a intentar</button></div>}
    {analysis && <div className="summary-ai__results"><section className="summary-ai__summary"><h3>Resumen general</h3><p>{analysis.summary}</p></section><div className="summary-ai__findings"><Findings title="Nuestros logros" icon="↗" items={analysis.achievements} /><Findings title="Errores y áreas de mejora" icon="◌" items={analysis.improvements} /><Findings title="Oportunidades desaprovechadas" icon="✦" items={analysis.opportunities} /></div><section className="summary-ai__recommendations"><h3>Recomendaciones prioritarias</h3>{analysis.recommendations.length ? analysis.recommendations.slice(0, 5).map((item, index) => <article key={index}><h4><span>{index + 1}</span>{item.action}</h4><p><strong>Por qué:</strong> {item.reason}</p><p><strong>Datos:</strong> {item.evidence}</p>{Array.isArray(item.steps) && item.steps.length > 0 && <ol>{item.steps.slice(0, 5).map((step, i) => <li key={i}>{step}</li>)}</ol>}<p><strong>Resultado a mejorar:</strong> {item.expected}</p><p><strong>Cómo comprobarlo:</strong> {item.measure}</p></article>) : <p>No hay evidencia suficiente para priorizar recomendaciones.</p>}</section></div>}
  </section>
}
