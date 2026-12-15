import { format } from '../DashboardPerformance/format'

export function metricText(value: number, suffix = '') {
  return Number.isFinite(value) ? format(value) + suffix : '—'
}
