import { goalState, metricLabels, observed, planRange, type Goal, type PlanPeriod } from './growthPlan'
import type { DashboardPost } from './dashboardAnalytics'
import { collectPlanHistory } from './growthJournal'

export type TrackingFact = { id: string; label: string; evidence: string; goalId?: string; goalLabel?: string }
export type PendingContent = { id: string; title: string; scheduled_date: string | null; status: string }
export function trackingFacts(accountId: string, posts: DashboardPost[], available: boolean, pending: PendingContent[], today: string) {
  const facts: TrackingFact[] = []
  for (const period of ['week', 'month'] as PlanPeriod[]) {
    const range = planRange(period, today)
    const plan = collectPlanHistory(accountId).find((p) => p.period === period && p.start === range.start)
    const goals = Array.isArray(plan?.goals) ? plan.goals as Goal[] : []
    const previousDay = new Date(`${today}T12:00:00Z`); previousDay.setUTCDate(previousDay.getUTCDate() - 1); const yesterday = previousDay.toISOString().slice(0, 10)
    for (const goal of goals) {
      if (!goal?.id || !metricLabels[goal.metric] || !Number.isFinite(goal.target) || goal.target <= 0) continue
      const current = goal.mode === 'auto' ? available ? observed(posts, goal.metric, range.start, today) : null : goal.current
      const complete = goal.mode === 'auto' && available && range.completedDays ? observed(posts, goal.metric, range.start, yesterday) : null
      const state = goalState(goal, current, range, complete)
      const label = `${metricLabels[goal.metric]} (${period === 'week' ? 'semanal' : 'mensual'})`
      facts.push({ id: `goal:${goal.id}`, goalId: goal.id, goalLabel: label, label, evidence: `Actual: ${current ?? 'no disponible'}; meta: ${goal.target}; cumplimiento: ${state.percent === null ? 'no disponible' : `${state.percent.toFixed(1)}%`}; estado: ${state.status}. ${goal.mode === 'manual' ? `Dato manual actualizado: ${goal.updatedAt}.` : 'Recuento de publicaciones sincronizadas; el historial puede estar incompleto.'}` })
      if (goal.mode === 'manual' && typeof goal.updatedAt === 'string' && goal.updatedAt.slice(0, 10) < today) facts.push({ id: `missing:${goal.id}`, goalId: goal.id, goalLabel: label, label: `Revisar ${label}`, evidence: `El valor de ${label} se introdujo manualmente el ${goal.updatedAt.slice(0, 10)} y no se ha actualizado hoy.` })
    }
  }
  for (const item of pending.slice(0, 30)) facts.push({ id: `content:${item.id}`, label: item.title, evidence: `Contenido de la agenda: ${item.title}; fecha: ${item.scheduled_date || 'sin fecha'}; estado: ${item.status}.` })
  if (!facts.some((fact) => fact.goalId)) facts.push({ id: 'missing:goals', label: 'Objetivos pendientes de definir', evidence: 'No hay objetivos guardados para los períodos actuales en este navegador.' })
  if (!available) facts.push({ id: 'missing:sync', label: 'Datos pendientes de sincronización', evidence: 'No se pudieron cargar publicaciones sincronizadas.' })
  return facts
}
