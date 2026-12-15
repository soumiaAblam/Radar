import type { DashboardPost } from './dashboardAnalytics'
import type { DailyMetrics } from '../types/metrics'

export type AnalysisPeriod = 'this_week' | 'last_week' | '7_days' | '30_days' | 'this_month' | 'last_month'
const day = 86400000
const key = (date: Date) => date.toISOString().slice(0, 10)
const shift = (date: Date, amount: number) => new Date(date.getTime() + amount * day)
export function madridDay(date = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date) }
export function analysisRanges(period: AnalysisPeriod, todayKey = madridDay()) {
  const today = new Date(`${todayKey}T12:00:00Z`), yesterday = shift(today, -1)
  const weekday = today.getUTCDay() || 7
  const monday = shift(today, 1 - weekday)
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1, 12))
  let start: Date, end: Date, previousStart: Date
  if (period === 'this_week') { start = monday; end = yesterday; previousStart = shift(start, -7) }
  else if (period === 'last_week') { start = shift(monday, -7); end = shift(monday, -1); previousStart = shift(start, -7) }
  else if (period === 'this_month') { start = monthStart; end = yesterday; previousStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1, 12)) }
  else if (period === 'last_month') { start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1, 12)); end = shift(monthStart, -1); previousStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 2, 1, 12)) }
  else { end = yesterday; start = shift(end, -(period === '7_days' ? 6 : 29)); previousStart = shift(start, -(period === '7_days' ? 7 : 30)) }
  const days = Math.max(0, Math.round((end.getTime() - start.getTime()) / day) + 1)
  const prevMonthEnd = period === 'this_month' || period === 'last_month' ? shift(start, -1) : null
  const previousAvailableDays = prevMonthEnd ? Math.round((prevMonthEnd.getTime() - previousStart.getTime()) / day) + 1 : days
  // En meses de distinta duración se comparan solo los días coincidentes.
  const comparableDays = Math.min(days, previousAvailableDays)
  return { start: key(start), end: days ? key(end) : null, previousStart: key(previousStart), previousEnd: comparableDays ? key(shift(previousStart, comparableDays - 1)) : null, comparableEnd: comparableDays ? key(shift(start, comparableDays - 1)) : null, days, comparableDays }
}
const average = (values: (number | null)[]) => { const valid = values.filter((x): x is number => x !== null && Number.isFinite(x)); return valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length * 10) / 10 : null }
export function analysisDataset(posts: DashboardPost[], daily: DailyMetrics[], period: AnalysisPeriod, todayKey = madridDay()) {
  const range = analysisRanges(period, todayKey)
  const select = (start: string, end: string | null) => end ? posts.filter((post) => { if (!post.publishedAt) return false; const date = new Date(post.publishedAt); if (Number.isNaN(date.getTime())) return false; const dateKey = madridDay(date); return dateKey >= start && dateKey <= end }) : []
  const summarize = (items: DashboardPost[]) => ({ count: items.length, viewsPerPost: average(items.map((p) => p.views)), likesPerPost: average(items.map((p) => p.likes)), commentsPerPost: average(items.map((p) => p.comments)), savesPerPost: average(items.map((p) => p.saves)), sharesPerPost: average(items.map((p) => p.shares)) })
  const selected = select(range.start, range.end), comparable = select(range.start, range.comparableEnd), previous = select(range.previousStart, range.previousEnd)
  const postsForAi = selected.slice().sort((a, b) => (b.views ?? -1) - (a.views ?? -1)).slice(0, 40).map((p) => ({ title: p.title.slice(0, 150), format: p.format, publishedAt: p.publishedAt, views: p.views, likes: p.likes, comments: p.comments, saves: p.saves, shares: p.shares, source: p.source }))
  const manual = daily.filter((r) => r.date >= range.start && range.end && r.date <= range.end).map((r) => ({ date: r.date, followers: r.followers, reach: r.reach }))
  return { range, selected: summarize(selected), comparable: summarize(comparable), previous: summarize(previous), posts: postsForAi, manual, limitations: ['Las métricas de publicaciones son valores acumulados al consultarlas, no interacciones ocurridas durante el período; las publicaciones más antiguas han tenido más tiempo para acumular resultados.', 'La sincronización puede no cubrir todo el historial y un cero importado puede significar dato no facilitado.', 'Los seguidores y el alcance solo están disponibles aquí como registros manuales; el alcance no se suma como personas únicas.', 'Temas, causas y objetivos no se deducen como hechos sin evidencia suficiente.'] }
}
