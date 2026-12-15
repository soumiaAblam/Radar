import { memo } from 'react'
import { engagementSample, getAverageEngagement, leadingGroup } from '../../lib/publicationAnalytics'
import type { PublicationRecord } from '../../types/publication'
import { format } from '../DashboardPerformance/format'
import Icon from '../Icon'

const names = { reel:'Reels', carousel:'Carruseles', image:'Imágenes', story:'Historias' }
const day = new Intl.DateTimeFormat('es-ES', {weekday:'long'})
function weekday(record: PublicationRecord) {
  const date = new Date(record.date + 'T12:00:00')
  return Number.isFinite(+date) ? day.format(date) : ''
}

type Props = { records: PublicationRecord[]; onOpen: (record: PublicationRecord) => void }

function PublicationInsights({ records, onOpen }: Props) {
  const rated = engagementSample(records)
  const byFormat = (record: PublicationRecord) => names[record.format]
  const views = leadingGroup(records, byFormat, 'views')
  const saves = leadingGroup(records, byFormat, 'saves')
  const engagement = leadingGroup(rated, byFormat, 'engagement')
  const bestDay = leadingGroup(rated, weekday, 'engagement')
  const hour = leadingGroup(rated, record => record.time ? record.time.slice(0,2) + ':00' : '', 'engagement')
  const sorted = [...rated].sort((a,b) => b.engagement - a.engagement)
  const best = sorted[0], low = sorted.at(-1)
  const compare = low && best && best.engagement.toFixed(2) !== low.engagement.toFixed(2)
  const average = getAverageEngagement(rated)

  return <>
    <section className="pub-reading">
      <h2><Icon name="trend"/> Qué muestran tus datos</h2>
      {rated.length ? <p>El engagement medio es del <strong>{format(average)} %</strong> en {rated.length} de {records.length} publicaciones.</p>
        : <p>Faltan visualizaciones positivas o métricas de interacción para calcular el engagement.</p>}
      <small>Media de los porcentajes de interacciones sobre visualizaciones de cada publicación.</small>
      {views && <p><b>{views.label}</b> encabezan las visualizaciones con una media de <b>{format(views.average)}</b> por publicación ({views.count} analizadas).</p>}
      {saves && <p><b>{saves.label}</b> registran más guardados de media, con {format(saves.average)} por publicación ({saves.count} analizadas).</p>}
      {engagement && <p><b>{engagement.label}</b> presentan el mayor engagement medio, del {format(engagement.average)} % ({engagement.count} analizadas).</p>}
      {bestDay && <p>Por día, el engagement medio más alto se observó en <b>{bestDay.label}</b> ({format(bestDay.average)} % en {bestDay.count} publicaciones).</p>}
      {hour && <p>Por separado, la franja de las <b>{hour.label}</b> registró la media más alta ({format(hour.average)} % en {hour.count} publicaciones).</p>}
      {(bestDay || hour) && <small>Horarios históricos. Instagram se registra en UTC y las horas manuales se usan tal como se introdujeron.</small>}
      <small>Se comparan grupos con al menos dos publicaciones por grupo. Si empatan, se omite la preferencia.</small>
    </section>
    <section className="pub-advice">
      <h2><Icon name="target"/> Diagnóstico y recomendaciones</h2>
      {compare ? <>
        <h3>Contrasta dos enfoques</h3>
        <p><button onClick={() => onOpen(best)}>{best.title}</button> obtuvo un {format(best.engagement)} % de engagement y <button onClick={() => onOpen(low)}>{low.title}</button> un {format(low.engagement)} %. La diferencia es de {format(best.engagement - low.engagement)} puntos porcentuales.</p>
        <p>Compara cómo presentan el tema. Prueba la apertura de la primera en otra pieza del mismo formato y mide el engagement tras el mismo número de días.</p>
      </> : <p>{rated.length < 2 ? 'Registra al menos dos publicaciones con visualizaciones e interacciones para comparar resultados.' : 'Los porcentajes son similares. Prueba dos aperturas para un mismo tema y compara los resultados.'}</p>}
      {saves && <><h3>Prueba contenido que se pueda consultar después</h3><p>El formato con más guardados de media es <b>{saves.label.toLowerCase()}</b>. Prueba una guía breve y compara sus guardados con la media de {format(saves.average)} de ese formato.</p></>}
    </section>
  </>
}

export default memo(PublicationInsights)
