export type GrowthTask = { id: string; title: string; description: string; priority: 'alta' | 'media' | 'baja'; justification: string; goalId: string; goalLabel?: string; recommendedDate: string; status: 'pendiente' | 'completada' | 'descartada'; createdAt: string; updatedAt: string }
export type GrowthAnalysis = { day: string; generatedAt: string; summary: string; recommendations: { title: string; evidence: string; hypothesis: string }[]; tasks: GrowthTask[]; input: unknown }
export type JournalEvent = { kind: string; at: string; details: unknown }
export type GrowthJournal = { version: 1; analyses: GrowthAnalysis[]; tasks: GrowthTask[]; events: JournalEvent[] }
const empty = (): GrowthJournal => ({ version: 1, analyses: [], tasks: [], events: [] })
const key = (accountId: string) => `retorika-growth-journal:v1:${accountId}`
export function readGrowthJournal(accountId: string): GrowthJournal {
  const raw = localStorage.getItem(key(accountId))
  if (!raw) return empty()
  const data = JSON.parse(raw)
  if (data?.version !== 1 || !Array.isArray(data.analyses) || !Array.isArray(data.tasks) || !Array.isArray(data.events)) throw new Error('No se puede leer el historial; no se sobrescribirá.')
  return data
}
export function updateGrowthJournal(accountId: string, change: (data: GrowthJournal) => GrowthJournal) {
  const previous = readGrowthJournal(accountId)
  const next = change(previous)
  localStorage.setItem(key(accountId), JSON.stringify(next))
  window.dispatchEvent(new CustomEvent('radar:growth-journal', { detail: { accountId } }))
  return next
}
export function recordGoalChange(accountId: string, details: unknown) {
  updateGrowthJournal(accountId, (journal) => ({ ...journal, events: [...journal.events, { kind: 'objetivo', at: new Date().toISOString(), details }] }))
}
export function collectPlanHistory(accountId: string) {
  const prefix = `retorika-growth-plan:v1:${accountId}:`
  const plans: { period: string; start: string; goals: unknown }[] = []
  for (let i = 0; i < localStorage.length; i++) { const item = localStorage.key(i); if (!item?.startsWith(prefix)) continue; const [period, start] = item.slice(prefix.length).split(':'); try { plans.push({ period, start, goals: JSON.parse(localStorage.getItem(item) || '[]') }) } catch { plans.push({ period, start, goals: 'No se pudo leer este registro.' }) } }
  return plans.sort((a, b) => a.start.localeCompare(b.start))
}
