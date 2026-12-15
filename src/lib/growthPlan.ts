import type { DashboardPost } from './dashboardAnalytics'
import { madridDay } from './dashboardAiAnalysis'

export type PlanPeriod = 'week' | 'month'
export type MetricId = 'new_followers' | 'net_followers' | 'views' | 'likes' | 'comments' | 'saves' | 'shares' | 'reach' | 'non_follower_reach' | 'profile_visits' | 'engagement' | 'carousel' | 'reel' | 'story' | 'active_days' | 'leads'
export const metricLabels: Record<MetricId, string> = { new_followers: 'Nuevos seguidores', net_followers: 'Crecimiento neto de seguidores', views: 'Visualizaciones', likes: 'Likes', comments: 'Comentarios', saves: 'Guardados', shares: 'Compartidos', reach: 'Cuentas alcanzadas', non_follower_reach: 'Alcance a no seguidores', profile_visits: 'Visitas al perfil', engagement: 'Tasa de engagement (%)', carousel: 'Carruseles publicados', reel: 'Reels publicados', story: 'Historias publicadas', active_days: 'Días activos de publicación', leads: 'Consultas o contactos comerciales' }
export type Goal = { id: string; metric: MetricId; target: number; originalTarget?: number; current: number; mode: 'auto' | 'manual'; updatedAt: string; baseline?: { min: number; recommended: number; ambitious: number; samples: number[] } }
const dayMs = 86400000
const key = (d: Date) => d.toISOString().slice(0, 10)
const fromKey = (d: string) => new Date(`${d}T12:00:00Z`)
const add = (d: Date, n: number) => new Date(d.getTime() + n * dayMs)
export function planRange(period: PlanPeriod, todayKey = madridDay()) {
  const today = fromKey(todayKey)
  const start = period === 'week' ? add(today, 1 - (today.getUTCDay() || 7)) : new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1, 12))
  const end = period === 'week' ? add(start, 6) : add(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1, 12)), -1)
  return { start: key(start), end: key(end), today: todayKey, totalDays: Math.round((end.getTime() - start.getTime()) / dayMs) + 1, completedDays: Math.max(0, Math.round((today.getTime() - start.getTime()) / dayMs)), remainingDays: Math.max(0, Math.round((end.getTime() - today.getTime()) / dayMs) + 1) }
}
function dateOf(post: DashboardPost) { if (!post.publishedAt) return null; const d = new Date(post.publishedAt); return Number.isNaN(d.getTime()) ? null : madridDay(d) }
function inRange(posts: DashboardPost[], start: string, end: string) { return posts.filter((post) => { const date = dateOf(post); return date !== null && date >= start && date <= end && post.source === 'instagram' }) }
export function observed(posts: DashboardPost[], metric: MetricId, start: string, end: string) {
  const items = inRange(posts, start, end)
  if (metric === 'active_days') return new Set(items.map(dateOf)).size
  if (metric === 'reel') return items.filter((p) => p.format.toLowerCase() === 'reel').length
  if (metric === 'carousel') return items.filter((p) => ['carousel', 'carousel_album'].includes(p.format.toLowerCase())).length
  if (metric === 'story') return items.filter((p) => p.format.toLowerCase() === 'story').length
  return null
}
export function historicSuggestions(posts: DashboardPost[], period: PlanPeriod, todayKey = madridDay()) {
  const range = planRange(period, todayKey), start = fromKey(range.start)
  const windows = Array.from({ length: period === 'week' ? 4 : 3 }, (_, i) => {
    const end = period === 'week' ? add(start, -(i * 7 + 1)) : add(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - i, 1, 12)), -1)
    const begin = period === 'week' ? add(end, -6) : new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1, 12))
    return { start: key(begin), end: key(end) }
  })
  // Sin cobertura en todos los períodos no se interpreta ausencia de datos como cero.
  if (windows.some((window) => !inRange(posts, window.start, window.end).length)) return []
  // El historial sincronizado del feed no garantiza incluir historias.
  return (['reel', 'carousel', 'active_days'] as MetricId[]).flatMap((metric) => {
    const samples = windows.map((w) => observed(posts, metric, w.start, w.end) ?? 0).sort((a, b) => a - b)
    const midpoint = samples.length % 2 ? samples[Math.floor(samples.length / 2)] : (samples[samples.length / 2 - 1] + samples[samples.length / 2]) / 2
    const recommended = Math.round(midpoint)
    return recommended > 0 ? [{ metric, min: samples[0], recommended, ambitious: samples.at(-1)!, samples }] : []
  })
}
export function goalState(goal: Goal, current: number | null, range: ReturnType<typeof planRange>, completedCurrent: number | null = null) {
  if (current === null || !Number.isFinite(current) || !Number.isFinite(goal.target) || goal.target <= 0) return { status: 'Datos insuficientes', percent: null, forecast: null }
  const percent = Math.max(0, current / goal.target * 100)
  if (current > goal.target) return { status: 'Objetivo superado', percent, forecast: null }
  if (current === goal.target) return { status: 'Objetivo alcanzado', percent, forecast: null }
  if (range.today > range.end) return { status: 'Objetivo no alcanzado', percent, forecast: null }
  // Solo se proyecta una serie de eventos del período, nunca una cifra manual puntual.
  if (goal.mode !== 'auto' || range.completedDays < 3 || completedCurrent === null) return { status: 'Datos insuficientes', percent, forecast: null }
  const expected = goal.target * (range.completedDays / range.totalDays)
  const forecast = Math.round(completedCurrent / range.completedDays * range.totalDays * 10) / 10
  return { status: completedCurrent > expected ? 'Por delante de lo previsto' : completedCurrent < expected ? 'Por debajo de lo previsto' : 'Según lo previsto', percent, forecast }
}
