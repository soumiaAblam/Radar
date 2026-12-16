import type { PublicationFiltersState, PublicationFormat, PublicationRecord, PublicationRecordInput } from '../types/publication'

export function calculateEngagement(record: Pick<PublicationRecordInput, 'views' | 'likes' | 'comments' | 'saves' | 'shares'>) {
  if (!record.views) return 0
  return ((record.likes + record.comments + record.saves + record.shares) / record.views) * 100
}

export function createPublicationRecord(input: PublicationRecordInput): PublicationRecord {
  return { ...input, id: `publication-${Date.now()}`, engagement: calculateEngagement(input) }
}

export function getAverageEngagement(records: PublicationRecord[]) {
  if (!records.length) return 0
  return records.reduce((total, record) => total + record.engagement, 0) / records.length
}

// Conservar la ñ y permitir escribir palabras sin tildes.
export function searchText(text: string) {
  return text.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC')
}

export function filterAndSortPublications(records: PublicationRecord[], filters: PublicationFiltersState) {
  const today = new Date()
  const minimumDate = new Date(today)
  if (filters.period !== 'all') minimumDate.setDate(today.getDate() - Number(filters.period))

  const search = searchText(filters.search?.trim() ?? '')
  const filtered = records.filter((record) => {
    if (search && !searchText(record.title + ' ' + record.topic).includes(search)) return false
    const matchesFormat = filters.format === 'all' || record.format === filters.format
    const matchesTopic = filters.topic === 'all' || record.topic === filters.topic
    const matchesPeriod = filters.period === 'all' || new Date(`${record.date}T00:00:00`) >= minimumDate
    return matchesFormat && matchesTopic && matchesPeriod
  })

  return filtered.sort((first, second) => {
    if (filters.sort === 'recent') return second.date.localeCompare(first.date) || (second.time ?? '').localeCompare(first.time ?? '')
    const a = first[filters.sort], b = second[filters.sort]
    if (!Number.isFinite(a)) return Number.isFinite(b) ? 1 : 0
    return Number.isFinite(b) ? b - a : -1
  })
}

export function engagementSample(records: PublicationRecord[]) {
  return records.filter(item => item.views > 0 && Number.isFinite(item.engagement))
}

export function publicationRanking(records: PublicationRecord[], metric: 'saves' | 'views' | 'engagement') {
  const valid = metric === 'engagement' ? engagementSample(records) :
    records.filter(item => item.format === (metric === 'views' ? 'reel' : 'carousel') && Number.isFinite(item[metric]))
  const sorted = valid.sort((a,b) => metric === 'engagement' ? a.engagement - b.engagement : b[metric] - a[metric])
  return sorted.slice(0,3).map(record => ({
    record, rank: sorted.findIndex(row => row[metric] === record[metric]) + 1,
  }))
}

// Se comparan grupos con al menos dos observaciones y se descartan empates a la precisión visible.
export function leadingGroup(records: PublicationRecord[], group: (record: PublicationRecord) => string, metric: 'views' | 'engagement' | 'saves') {
  const groups = new Map<string, { count: number; sum: number }>()
  for (const record of records) {
    if (!Number.isFinite(record[metric])) continue
    const key = group(record)
    if (!key) continue
    const bucket = groups.get(key) ?? { count: 0, sum: 0 }
    bucket.count++
    bucket.sum += record[metric]
    groups.set(key,bucket)
  }
  const eligible = Array.from(groups, ([label, { count, sum }]) => ({label, count, average: sum / count}))
    .filter(group => group.count >= 2).sort((a,b) => b.average - a.average)
  if (eligible.length < 2 || eligible[0].average.toFixed(2) === eligible[1].average.toFixed(2)) return null
  return eligible[0]
}

export function getFormatComparison(records: PublicationRecord[]) {
  const formats: PublicationFormat[] = ['reel', 'carousel', 'image', 'story']
  return formats.map((format) => {
    const matchingRecords = records.filter((record) => record.format === format)
    const totalViews = matchingRecords.reduce((total, record) => total + record.views, 0)
    const totalSaves = matchingRecords.reduce((total, record) => total + record.saves, 0)
    return { format, count: matchingRecords.length, averageViews: matchingRecords.length ? totalViews / matchingRecords.length : 0, averageSaves: matchingRecords.length ? totalSaves / matchingRecords.length : 0 }
  }).filter((comparison) => comparison.count)
}

export function getBestTiming(records: PublicationRecord[]) {
  const byDay = new Map<string, { total: number, count: number }>()
  const byTime = new Map<string, { total: number, count: number }>()

  records.forEach((record) => {
    const day = new Intl.DateTimeFormat('es-ES', { weekday: 'long' }).format(new Date(`${record.date}T12:00:00`))
    const dayValues = byDay.get(day) ?? { total: 0, count: 0 }
    byDay.set(day, { total: dayValues.total + record.engagement, count: dayValues.count + 1 })
    if (record.time) {
      const timeValues = byTime.get(record.time) ?? { total: 0, count: 0 }
      byTime.set(record.time, { total: timeValues.total + record.engagement, count: timeValues.count + 1 })
    }
  })

  const bestFrom = (values: Map<string, { total: number, count: number }>) => [...values.entries()].sort((first, second) => (second[1].total / second[1].count) - (first[1].total / first[1].count))[0]?.[0]
  return { day: bestFrom(byDay), time: bestFrom(byTime) }
}
