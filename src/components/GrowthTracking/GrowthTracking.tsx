import { useEffect, useRef, useState } from 'react'
import type { RadarAccount } from '../../context/AccountContext'
import type { DashboardPost } from '../../lib/dashboardAnalytics'
import { madridDay } from '../../lib/dashboardAiAnalysis'
import { loadDailyMetrics } from '../../lib/metricsStorage'
import { collectPlanHistory, updateGrowthJournal, type GrowthTask } from '../../lib/growthJournal'
import { trackingFacts, type PendingContent, type TrackingFact } from '../../lib/growthTracking'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import { useGrowthJournal } from './GrowthTasks'
import './growth-tracking.css'

type AiResult = { summary: string; recommendations: { title: string; evidenceId: string; hypothesis: string }[]; tasks: { title: string; description: string; priority: GrowthTask['priority']; evidenceId: string; recommendedDate: string }[] }
const pendingRequests = new Map<string, Promise<AiResult>>()
export default function GrowthTracking({ account, posts, loading, error }: { account: RadarAccount; posts: DashboardPost[]; loading: boolean; error: string }) {
  const journal = useGrowthJournal(account.id)
  const [agenda, setAgenda] = useState<PendingContent[]>([]), [agendaLoading, setAgendaLoading] = useState(true), [agendaError, setAgendaError] = useState('')
  const [generating, setGenerating] = useState(false), [notice, setNotice] = useState('')
  const attempted = useRef('')
  const today = madridDay()
  useEffect(() => {
    let active = true
    const load = async () => {
      if (account.source !== 'instagram') { setAgendaLoading(false); return }
      setAgendaLoading(true); setAgendaError('')
      try { await ensureDemoSession(); const result = await supabase.from('editorial_content').select('id,title,scheduled_date,status').eq('account_id', account.id).in('status', ['selected', 'editing', 'scheduled']).order('scheduled_date', { ascending: true }).limit(50); if (result.error) throw result.error; if (active) setAgenda((result.data ?? []) as PendingContent[]) }
      catch { if (active) setAgendaError('No se pudo consultar la agenda; las tareas pendientes pueden estar incompletas.') }
      finally { if (active) setAgendaLoading(false) }
    }
    void load()
    const refresh = () => { void load() }; window.addEventListener('radar:editorial-updated', refresh)
    return () => { active = false; window.removeEventListener('radar:editorial-updated', refresh) }
  }, [account.id, account.source])
  const latest = journal?.analyses.at(-1) ?? null
  useEffect(() => {
    const isToday = (event: { kind: string; details: unknown }) => event.kind === 'revision_diaria' && typeof event.details === 'object' && event.details !== null && 'day' in event.details && event.details.day === today
    if (!journal || loading || agendaLoading || journal.events.some(isToday)) return
    try {
      const facts = trackingFacts(account.id, posts, !error, agenda, today)
      updateGrowthJournal(account.id, (current) => current.events.some(isToday) ? current : {
        ...current,
        events: [...current.events, { kind: 'revision_diaria', at: new Date().toISOString(), details: { day: today, facts, agendaAvailable: !agendaError } }],
      })
    } catch { setNotice('No se pudo guardar la revisión diaria en este navegador.') }
  }, [journal, loading, agendaLoading, account.id, posts, error, agenda, agendaError, today])
  const generate = async () => {
    if (!journal || generating || loading || agendaLoading || account.source !== 'instagram') return
    setGenerating(true); setNotice('')
    try {
      const facts = trackingFacts(account.id, posts, !error, agenda, today)
      if (agendaError) facts.push({ id: 'missing:agenda', label: 'Agenda no disponible', evidence: agendaError })
      const recentHistory = journal.events.filter((e) => e.kind === 'tarea' || e.kind === 'objetivo').slice(-10)
      const body = { accountId: account.id, today, facts, recentHistory }
      const requestKey = JSON.stringify(body)
      let request = pendingRequests.get(requestKey)
      if (!request) {
        request = (async () => { await ensureDemoSession(); const { data, error: failure } = await supabase.functions.invoke('instagram-growth-tracking', { body }); if (failure) { const details = 'context' in failure && failure.context instanceof Response ? await failure.context.json().catch(() => null) : null; throw new Error(details?.error || 'No se pudo generar el seguimiento.') } if (!data?.analysis || !Array.isArray(data.analysis.tasks) || !Array.isArray(data.analysis.recommendations) || typeof data.analysis.summary !== 'string') throw new Error('La respuesta de IA no es válida.'); return data.analysis as AiResult })()
        pendingRequests.set(requestKey, request); void request.then(() => pendingRequests.delete(requestKey), () => pendingRequests.delete(requestKey))
      }
      const analysis = await request, generatedAt = new Date().toISOString()
      const fact = (id: string): TrackingFact | undefined => facts.find((f) => f.id === id)
      if (analysis.recommendations.some((item) => !fact(item.evidenceId)) || analysis.tasks.some((item) => !fact(item.evidenceId))) throw new Error('La respuesta incluye referencias sin datos verificables.')
      const tasks: GrowthTask[] = analysis.tasks.map((item) => { const source = fact(item.evidenceId)!; return { id: crypto.randomUUID(), title: item.title, description: item.description, priority: item.priority, justification: source.evidence, goalId: source.goalId || '', goalLabel: source.goalLabel, recommendedDate: item.recommendedDate, status: 'pendiente', createdAt: generatedAt, updatedAt: generatedAt } })
      const recommendations = analysis.recommendations.map((item) => ({ title: item.title, evidence: fact(item.evidenceId)!.evidence, hypothesis: item.hypothesis }))
      updateGrowthJournal(account.id, (current) => { const existing = new Set(current.tasks.map((item) => `${item.title.trim().toLocaleLowerCase('es-ES')}|${item.goalId}`)); const fresh = tasks.filter((item) => !existing.has(`${item.title.trim().toLocaleLowerCase('es-ES')}|${item.goalId}`)); return { ...current, analyses: [...current.analyses, { day: today, generatedAt, summary: analysis.summary, recommendations, tasks: fresh, input: facts }], tasks: [...current.tasks, ...fresh], events: [...current.events, { kind: 'analisis', at: generatedAt, details: { day: today, tasksAdded: fresh.length } }] } })
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : 'No se pudo generar el seguimiento.') }
    finally { setGenerating(false) }
  }
  useEffect(() => {
    if (!journal || loading || agendaLoading || generating || account.source !== 'instagram' || journal.analyses.some((a) => a.day === today) || attempted.current === `${account.id}:${today}`) return
    attempted.current = `${account.id}:${today}`; void generate()
    // La revisión automática se solicita una sola vez por día; una actualización posterior es manual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journal, loading, agendaLoading, account.id, account.source, today])
  const exportHistory = () => {
    if (!journal) return
    try {
      const plans = collectPlanHistory(account.id)
      const data = { version: 1, exportedAt: new Date().toISOString(), scope: 'Datos del navegador actual; no incluye registros anteriores que no se guardaron.', resumen: { analisis: journal.analyses.length, planes: plans.length, recomendaciones: journal.analyses.reduce((sum, item) => sum + item.recommendations.length, 0), tareasCompletadas: journal.tasks.filter((item) => item.status === 'completada').length, tareasPendientes: journal.tasks.filter((item) => item.status === 'pendiente').length, cambiosRegistrados: journal.events.length }, planes: plans, datosManualesActuales: loadDailyMetrics(account.id), historial: journal }
      const href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), link = document.createElement('a'); link.href = href; link.download = `radar-historial-crecimiento-${today}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(href), 1000)
    } catch { setNotice('No se pudo crear el archivo del historial.') }
  }
  return <section className="growth-tracking premium-panel" aria-labelledby="growth-tracking-title"><header><div><h2 id="growth-tracking-title">Seguimiento diario</h2><p>Revisa tus objetivos y convierte los datos en acciones.</p></div><button type="button" disabled={generating || loading || agendaLoading || account.source !== 'instagram' || !journal} onClick={() => void generate()}>{generating ? 'Actualizando…' : '↻ Actualizar análisis'}</button></header><p className="growth-tracking__note">Se revisa al abrir la página, como máximo una vez al día; no se ejecuta con el navegador cerrado. El análisis envía a Gemini los objetivos, el progreso, los títulos de la agenda y el historial reciente. No modifica metas ni publica contenido.</p>{agendaError && <p role="alert">{agendaError}</p>}{notice && <p className="growth-tracking__error" role="alert">{notice}</p>}{generating && <p role="status">Analizando los datos disponibles…</p>}{journal === null ? <p role="alert">El historial no se puede leer. No se sobrescribirán los datos.</p> : latest ? <><div className="growth-tracking__summary"><strong>Último análisis · {new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(latest.generatedAt))}</strong><p>{latest.summary}</p>{latest.day !== today && <p>Este análisis es anterior a hoy; actualízalo para revisar los datos recientes.</p>}</div><div className="growth-tracking__recommendations">{latest.recommendations.length ? latest.recommendations.map((item, index) => <article key={index}><h3>{item.title}</h3><p><strong>Dato observado:</strong> {item.evidence}</p>{item.hypothesis && <p><strong>Hipótesis:</strong> {item.hypothesis}</p>}</article>) : <p>No hay información suficiente para recomendar acciones.</p>}</div></> : !generating && <p>No hay análisis guardados. Añade objetivos o revisa los datos y pulsa «Actualizar análisis».</p>}<details><summary>Historial y copia en archivo</summary><p>Los análisis, tareas y cambios se guardan en este navegador. La copia incluye el resumen y los registros disponibles; no recupera cambios anteriores a esta función.</p><button type="button" disabled={!journal} onClick={exportHistory}>Descargar historial JSON</button></details></section>
}
