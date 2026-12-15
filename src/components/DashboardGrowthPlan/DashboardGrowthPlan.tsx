import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { RadarAccount } from '../../context/AccountContext'
import type { DashboardPost } from '../../lib/dashboardAnalytics'
import { goalState, historicSuggestions, metricLabels, observed, planRange, type Goal, type MetricId, type PlanPeriod } from '../../lib/growthPlan'
import { recordGoalChange } from '../../lib/growthJournal'
import GrowthTasks from '../GrowthTracking/GrowthTasks'
import './dashboard-growth-plan.css'

const labels = Object.entries(metricLabels) as [MetricId, string][]
const dateLabel = (value: string) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
type Draft = { metric: MetricId; target: string; current: string; mode: 'auto' | 'manual' }
const blank: Draft = { metric: 'new_followers', target: '', current: '', mode: 'manual' }
const autoMetrics: MetricId[] = ['carousel', 'reel', 'active_days']

function PeriodPlan({ account, posts, loading, error, period }: { account: RadarAccount; posts: DashboardPost[]; loading: boolean; error: string; period: PlanPeriod }) {
  const range = planRange(period)
  const storageKey = `retorika-growth-plan:v1:${account.id}:${period}:${range.start}`
  const [goals, setGoals] = useState<Goal[]>(() => { try { const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]'); return Array.isArray(saved) ? saved : [] } catch { return [] } })
  const [editing, setEditing] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(blank)
  const [message, setMessage] = useState('')
  const [checked, setChecked] = useState(() => localStorage.getItem(storageKey) !== null)
  const observedAt = useMemo(() => new Date().toISOString(), [posts])
  const suggestions = useMemo(() => historicSuggestions(posts, period, range.today), [posts, period, range.today])
  const available = account.source === 'instagram' && !loading && !error
  useEffect(() => {
    if (checked || loading || error || account.source !== 'instagram') return
    if (!suggestions.length) return
    const alreadySaved = localStorage.getItem(storageKey)
    if (alreadySaved !== null) { try { const saved = JSON.parse(alreadySaved); if (Array.isArray(saved)) setGoals(saved) } catch { /* No sobrescribir datos que no se hayan podido leer. */ } setChecked(true); return }
    const suggested: Goal[] = suggestions.map((item) => ({ id: crypto.randomUUID(), metric: item.metric, target: item.recommended, originalTarget: item.recommended, current: 0, mode: 'auto', updatedAt: new Date().toISOString(), baseline: { min: item.min, recommended: item.recommended, ambitious: item.ambitious, samples: item.samples } }))
    try { localStorage.setItem(storageKey, JSON.stringify(suggested)); try { recordGoalChange(account.id, { action: 'creados_automaticamente', period, start: range.start, before: [], after: suggested }) } catch (reason) { localStorage.removeItem(storageKey); throw reason } setGoals(suggested); setChecked(true) }
    catch { setMessage('No se pudieron guardar los objetivos en este navegador.'); setChecked(true) }
  }, [checked, loading, error, account.source, suggestions, storageKey])
  const persist = (next: Goal[], action: string) => { try { const old = localStorage.getItem(storageKey); localStorage.setItem(storageKey, JSON.stringify(next)); try { recordGoalChange(account.id, { action, period, start: range.start, before: goals, after: next }) } catch (reason) { if (old === null) localStorage.removeItem(storageKey); else localStorage.setItem(storageKey, old); throw reason } setGoals(next); setChecked(true); return true } catch { setMessage('No se pudo guardar el objetivo y su historial en este navegador.'); return false } }
  const openNew = () => { setEditing(null); setDraft(blank); setFormOpen(true); setMessage('') }
  const openEdit = (goal: Goal) => { setEditing(goal.id); setDraft({ metric: goal.metric, target: String(goal.target), current: String(goal.current), mode: goal.mode }); setFormOpen(true); setMessage('') }
  const save = (event: FormEvent) => {
    event.preventDefault()
    const target = Number(draft.target), current = Number(draft.current)
    if (!draft.target.trim() || !Number.isFinite(target) || target <= 0 || (draft.mode === 'manual' && (!draft.current.trim() || !Number.isFinite(current) || (current < 0 && draft.metric !== 'net_followers')))) { setMessage('Introduce una meta mayor que cero y un valor actual válido.'); return }
    if (goals.some((goal) => goal.metric === draft.metric && goal.id !== editing)) { setMessage('Ya existe un objetivo para esta métrica en este período.'); return }
    const previous = goals.find((goal) => goal.id === editing)
    if (previous && previous.target !== target && !window.confirm(`¿Autorizar el cambio de la meta de ${previous.target} a ${target}? El valor anterior se conservará en el historial.`)) return
    const next: Goal = { id: editing || crypto.randomUUID(), metric: draft.metric, target, originalTarget: previous?.originalTarget ?? previous?.target ?? target, current: draft.mode === 'manual' ? current : 0, mode: draft.mode, updatedAt: new Date().toISOString(), ...(previous?.baseline ? { baseline: previous.baseline } : {}) }
    if (persist(editing ? goals.map((g) => g.id === editing ? next : g) : [...goals, next], editing ? 'modificado' : 'creado')) { setFormOpen(false); setEditing(null); setMessage('Objetivo guardado en este navegador.') }
  }
  const remove = (goal: Goal) => { if (window.confirm(`¿Eliminar el objetivo «${metricLabels[goal.metric]}» de este plan? El historial conservará sus valores.`)) { if (persist(goals.filter((g) => g.id !== goal.id), 'eliminado')) setMessage('Objetivo eliminado del plan; se conserva en el historial.') } }
  const yesterday = new Date(`${range.today}T12:00:00Z`); yesterday.setUTCDate(yesterday.getUTCDate() - 1); const yesterdayKey = yesterday.toISOString().slice(0, 10)
  const number = (value: number) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(value)
  return <div className="growth-plan__body">
    <div className="growth-plan__period"><div><strong>{dateLabel(range.start)} – {dateLabel(range.end)}</strong><span>Quedan {range.remainingDays} {range.remainingDays === 1 ? 'día' : 'días'}, incluido hoy · hora de Madrid</span></div><button type="button" className="growth-plan__button" onClick={openNew}>＋ Añadir objetivo</button></div>
    <p className="growth-plan__note">Las metas se guardan por cuenta y período en este navegador; no se modifican automáticamente. Las propuestas se basan en {period === 'week' ? 'las cuatro semanas' : 'los tres meses'} anteriores con publicaciones disponibles, no en una capacidad de producción confirmada. La sincronización puede no incluir todo el historial ni las historias.</p>
    {loading && <p className="growth-plan__message" role="status">Cargando el historial de publicaciones…</p>}
    {error && <p className="growth-plan__message" role="alert">No se ha podido cargar el historial. Puedes añadir objetivos manuales.</p>}
    {account.source !== 'instagram' && <p className="growth-plan__message">Selecciona una cuenta de Instagram conectada para usar el historial; también puedes crear objetivos manuales.</p>}
    {!loading && !error && !suggestions.length && !goals.some((g) => g.baseline) && <p className="growth-plan__message">No hay historial suficiente en cada período anterior para proponer metas fiables. Añade objetivos manuales o sincroniza más publicaciones.</p>}
    {formOpen && <form className="growth-plan__form" onSubmit={save}><div className="growth-plan__form-head"><h3>{editing ? 'Editar objetivo' : 'Añadir objetivo'}</h3><button type="button" aria-label="Cerrar formulario" onClick={() => { setFormOpen(false); setEditing(null); setMessage('') }}>×</button></div><div className="growth-plan__fields"><label>Métrica<select disabled={!!editing} value={draft.metric} onChange={(event) => { const metric = event.target.value as MetricId; setDraft({ ...draft, metric, mode: 'manual', current: '' }) }}>{labels.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label>Meta<input type="number" step="any" min="0.01" required value={draft.target} onChange={(event) => setDraft({ ...draft, target: event.target.value })} /></label>{autoMetrics.includes(draft.metric) && <label>Actualización<select value={draft.mode} onChange={(event) => setDraft({ ...draft, mode: event.target.value as Draft['mode'] })}><option value="manual">Manual</option><option value="auto">Publicaciones sincronizadas</option></select></label>}{draft.mode === 'manual' && <label>Valor actual<input type="number" step="any" min={draft.metric === 'net_followers' ? undefined : '0'} required value={draft.current} onChange={(event) => setDraft({ ...draft, current: event.target.value })} /></label>}</div><button type="submit" className="growth-plan__button">Guardar objetivo</button></form>}
    {message && <p className="growth-plan__message" role="status">{message}</p>}
    {goals.length > 0 && <div className="growth-plan__grid">{goals.map((goal) => {
      const current = goal.mode === 'auto' ? available ? observed(posts, goal.metric, range.start, range.today) : null : goal.current
      const completed = goal.mode === 'auto' && available && range.completedDays ? observed(posts, goal.metric, range.start, yesterdayKey) : null
      const state = goalState(goal, current, range, completed)
      return <article className="growth-plan__card" key={goal.id}><div className="growth-plan__card-top"><span>{goal.mode === 'auto' ? 'Publicaciones sincronizadas' : 'Actualización manual'}</span><div><button type="button" onClick={() => openEdit(goal)} aria-label={`Editar ${metricLabels[goal.metric]}`}>Editar</button><button type="button" onClick={() => remove(goal)} aria-label={`Eliminar ${metricLabels[goal.metric]}`}>×</button></div></div><h3>{metricLabels[goal.metric]}</h3><p className="growth-plan__value"><strong>{current === null ? '—' : number(current)}</strong> <span>/ {number(goal.target)}{goal.metric === 'engagement' ? '%' : ''}</span></p><div className="growth-plan__progress"><span>{state.percent === null ? 'Sin datos' : `${number(state.percent)}% completado`}</span><b>{state.status}</b></div><div className="growth-plan__track" role="progressbar" aria-label={`Progreso de ${metricLabels[goal.metric]}`} aria-valuenow={Math.min(100, state.percent ?? 0)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={state.percent === null ? 'Sin datos' : `${number(state.percent)}%`}><i style={{ width: `${Math.min(100, state.percent ?? 0)}%` }} /></div><p className="growth-plan__meta">{state.forecast === null ? 'Previsión: datos insuficientes para proyectar.' : `Previsión orientativa: ${number(state.forecast)} al final, si se mantiene el ritmo de días completos.`}</p><p className="growth-plan__meta">{goal.mode === 'manual' ? 'Actualizado manualmente' : 'Datos consultados en esta sesión'}: {new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(goal.mode === 'manual' ? goal.updatedAt : observedAt))}</p>{goal.baseline && <div className="growth-plan__baseline"><strong>Referencia histórica disponible</strong><span>Mínimo: {number(goal.baseline.min)} · Recomendado: {number(goal.baseline.recommended)} · Ambicioso: {number(goal.baseline.ambitious)}</span><small>Valores observados: {goal.baseline.samples.map(number).join(', ')}. La meta guardada puede personalizarse.</small></div>}</article>
    })}</div>}
  </div>
}

export default function DashboardGrowthPlan({ account, posts, loading, error }: { account: RadarAccount; posts: DashboardPost[]; loading: boolean; error: string }) {
  const [period, setPeriod] = useState<PlanPeriod>('week')
  return <section className="growth-plan premium-panel" aria-labelledby="growth-plan-title"><header className="growth-plan__header"><span aria-hidden="true">↗</span><div><h2 id="growth-plan-title">Mi plan de crecimiento</h2><p>Metas claras para avanzar a tu ritmo.</p></div></header><div className="growth-plan__tabs" role="group" aria-label="Período del plan"><button type="button" aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>Mi plan semanal</button><button type="button" aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>Mi plan mensual</button></div><PeriodPlan key={`${account.id}:${period}:${planRange(period).start}`} account={account} posts={posts} loading={loading} error={error} period={period} /><GrowthTasks accountId={account.id} /></section>
}
