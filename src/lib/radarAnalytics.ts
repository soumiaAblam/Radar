import { engagementSample, getAverageEngagement, leadingGroup } from './publicationAnalytics'
import type { PublicationRecord } from '../types/publication'

export type RadarOpportunity = {
  title: string
  insight: string
  evidence: string
  tone: 'blue' | 'pink' | 'green'
  value?: string
  label?: string
}

export type RadarExperiment = {
  number: string
  title: string
  description: string
  metric: string
}

const formats = { reel:'Reels', carousel:'Carruseles', image:'Imágenes', story:'Historias' }
const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits:2, useGrouping:'always' })
const day = new Intl.DateTimeFormat('es-ES', {weekday:'long'})
function weekday(record:PublicationRecord) {
  const date = new Date(record.date + 'T12:00:00')
  return Number.isFinite(+date) ? day.format(date) : ''
}

function sample(count:number) {
  return count === 1 ? '1 publicación' : count + ' publicaciones'
}

export function createRadarInsights(records: PublicationRecord[]) {
  const viewed = records.filter(record => Number.isFinite(record.views))
  const format = leadingGroup(viewed, record => formats[record.format], 'views')
  const averageViews = viewed.length ? number.format(viewed.reduce((sum, record) => sum + record.views, 0) / viewed.length) : null
  const topics = records.filter(record => record.topic?.trim() && record.topic !== 'Instagram' && Number.isFinite(record.saves))
  const topic = leadingGroup(topics, record => record.topic.trim(), 'saves')
  const rated = engagementSample(records)
  const bestDay = leadingGroup(rated, weekday, 'engagement')
  const hour = leadingGroup(rated, record => /^([01]\d|2[0-3]):/.test(record.time) ? record.time.slice(0,2) + ':00' : '', 'engagement')
  const zone = rated.some(r => r.imported) ? rated.every(r => r.imported) ? ' UTC' : ' (Instagram en UTC y horas manuales originales)' : ''
  const timing = hour ?? bestDay
  const average = rated.length ? number.format(getAverageEngagement(rated)) + ' %' : null

  const opportunities: RadarOpportunity[] = [
    {
      title: format ? format.label : 'Visualizaciones',
      value: format ? number.format(format.average) : averageViews ?? undefined,
      label: format ? 'vistas de media en este formato' : 'vistas de media general',
      insight: format ? format.label + ' lideran con ' + number.format(format.average) + ' visualizaciones de media.'
        : averageViews ? 'Media general de ' + averageViews + ' visualizaciones. Aún no destaca un formato.' : 'Añade visualizaciones para comparar formatos.',
      evidence: !records.length ? 'Aún no hay publicaciones analizadas' : format ? sample(format.count) + ' de este formato'
        : viewed.length ? sample(viewed.length) + ' con visualizaciones registradas' : 'Sin datos suficientes',
      tone:'blue',
    },
    {
      title: topic?.label ?? 'Temas y guardados',
      value: topic ? number.format(topic.average) : undefined,
      label: 'guardados de media',
      insight: topic ? '«' + topic.label + '» registra la mayor media de guardados por publicación.'
        : topics.length ? 'Temas registrados, sin un líder claro. Compara los guardados de más piezas sobre los mismos temas.'
        : 'Clasifica por tema tus publicaciones manuales para comparar sus guardados.',
      evidence: topic ? sample(topic.count) + ' · ' + number.format(topic.average) + ' guardados de media'
        : topics.length ? [...new Set(topics.map(record => record.topic))].slice(0,3).join(' · ') : 'Tema pendiente de clasificar',
      tone:'pink',
    },
    {
      title: hour ? 'Franja destacada' : bestDay ? 'Día destacado' : 'Horario por validar',
      value: timing?.label,
      label: hour ? 'hora de publicación' + zone : 'por engagement medio',
      insight: hour ? 'La franja de las ' + hour.label + zone + ' tiene el mayor engagement medio.' :
        bestDay ? 'El ' + bestDay.label + ' registra el mayor engagement medio.' : 'Compara distintas franjas con vistas e interacciones registradas.',
      evidence: timing ? number.format(timing.average) + ' % en ' + sample(timing.count) +
        (bestDay && hour ? '. Por separado, destaca el ' + bestDay.label + ' (' + number.format(bestDay.average) + ' %).' : '') : 'Horario pendiente de registrar',
      tone:'green',
    },
  ]

  const experiments: RadarExperiment[] = [
    {
      number:'01',
      title: format ? 'Prueba más ' + format.label.toLowerCase() : 'Compara dos formatos',
      description: format ? 'Adapta un tema anterior al formato destacado. Compara sus vistas tras el mismo número de días.'
        : 'Publica un reel y un carrusel sobre un mismo tema. Compara las vistas tras el mismo número de días.',
      metric: averageViews ? 'Media general de referencia · ' + averageViews + ' vistas' : 'Mide las visualizaciones por publicación',
    },
    {
      number:'02',
      title: topic ? 'Desarrolla «' + topic.label + '»' : 'Prueba dos temas',
      description: topic ? 'Convierte el tema en una guía breve. Compara sus guardados con los de otras piezas del mismo tema.'
        : 'Prepara dos guías del mismo formato sobre temas distintos. Anota sus temas y compara los guardados.',
      metric: topic ? 'Media del tema · ' + number.format(topic.average) + ' guardados' : 'Mide los guardados por publicación',
    },
    {
      number:'03',
      title: hour ? 'Prueba las ' + hour.label + (zone === ' UTC' ? zone : '') : 'Compara dos horarios',
      description: hour ? 'Publica en la franja de las ' + hour.label + zone + ' y en tu horario habitual. Mantén el formato y el tema.'
        : 'Publica dos piezas similares en franjas distintas del mismo día de la semana. Compara su engagement.',
      metric: average ? 'Engagement medio de referencia · ' + average : 'Mide el engagement por publicación',
    },
  ]
  return { opportunities, experiments }
}
