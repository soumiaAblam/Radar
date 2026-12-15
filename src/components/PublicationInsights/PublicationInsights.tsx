import { memo } from 'react'
import { engagementSample, getAverageEngagement, leadingGroup } from '../../lib/publicationAnalytics'
import type { PublicationRecord } from '../../types/publication'
import { format } from '../DashboardPerformance/format'
import { Pulse, Timing, Connection, FormatArt, Lens } from './InsightArt'
import './publication-insights.css'

const names = { reel:'Reels', carousel:'Carruseles', image:'Imágenes', story:'Historias' }
const day = new Intl.DateTimeFormat('es-ES', {weekday:'long'})
function weekday(record: PublicationRecord) {
  const date = new Date(record.date + 'T12:00:00')
  return Number.isFinite(+date) ? day.format(date) : ''
}

type Props = { records: PublicationRecord[]; onOpen: (record: PublicationRecord) => void }

function PublicationInsights({ records, onOpen }: Props) {
  const rated = engagementSample(records)
  const byFormat = (record: PublicationRecord) => record.format
  const views = leadingGroup(records, byFormat, 'views')
  const saves = leadingGroup(records, byFormat, 'saves')
  const engagement = leadingGroup(rated, byFormat, 'engagement')
  const bestDay = leadingGroup(rated, weekday, 'engagement')
  const hour = leadingGroup(rated, record => record.time ? record.time.slice(0,2) + ':00' : '', 'engagement')
  const sorted = [...rated].sort((a,b) => b.engagement - a.engagement)
  const best = sorted[0], low = sorted.at(-1)
  const compare = low && best && best.engagement.toFixed(2) !== low.engagement.toFixed(2)
  const average = getAverageEngagement(rated)

  const leader = views ?? engagement ?? saves
  const winner = leader?.label as PublicationRecord['format'] | undefined
  const metric = views ? 'visualizaciones' : engagement ? 'engagement' : 'guardados'
  const utc = rated.some(item => item.imported) ? rated.every(item => item.imported) ? 'UTC' : 'Instagram en UTC · horas manuales tal como se registraron' : ''
  const example = (record:PublicationRecord) => <button onClick={() => onOpen(record)} title={record.title}>
    <span>{record.title}</span><b>{format(record.engagement)} %</b>
  </button>

  return <div className="pub-story">
    <section className="pub-reading">
      <h2>Qué muestran tus datos</h2>
      <div className="pub-narrative">
        <div className="pub-patterns">
          <div className="pub-pulse">
            <Pulse/>
            <div>Tu engagement medio
              <strong>{rated.length ? format(average) + ' %' : 'Sin datos'}</strong>
              {rated.length < records.length && <small>{rated.length ? 'Calculado en ' + rated.length + ' de ' + records.length + ' publicaciones' : 'Faltan vistas o interacciones medibles'}</small>}
            </div>
          </div>
          {(bestDay || hour) ? <>
            <div className="pub-times">
              {bestDay && <div><Timing/><span>Mejor día<b>{bestDay.label}</b></span></div>}
              {hour && <div><Timing clock/><span>Mejor hora<b>{hour.label} – {hour.label.slice(0,2)}:59</b></span></div>}
            </div>
            <small>Por engagement medio · {bestDay && hour ? 'día y hora por separado' : 'histórico'}{utc && ' · ' + utc}</small>
          </> : <small>Aún no destaca un día ni una franja por engagement.</small>}
        </div>
        <Connection/>
        <div className="pub-winner">
          <FormatArt format={winner}/>
          {leader && winner ? <div>
            Lideran en {metric}
            <h3>{names[winner]}</h3>
            <strong>{format(leader.average)}{metric === 'engagement' && ' %'}</strong>
            {metric === 'engagement' ? 'de engagement medio' : metric + ' de media'}
            {views && engagement && <small>Mayor engagement · {names[engagement.label as keyof typeof names]} ({format(engagement.average)} %)</small>}
          </div> : <div><h3>Sin líder claro</h3>Se necesitan dos formatos con al menos dos publicaciones cada uno y medias distintas.</div>}
        </div>
      </div>
    </section>
    <section className="pub-advice">
      <Lens/>
      <div>
        <h2>Diagnóstico y recomendaciones</h2>
        <ol>
          <li>
            {compare ? <>
              <p><b>Prueba el inicio de la publicación con mayor engagement.</b> Úsalo en otra del mismo formato y compara ambas tras el mismo número de días.</p>
              <div className="pub-examples">{example(best)}<span>frente a</span>{example(low)}</div>
            </> : rated.length < 2
              ? <p><b>Completa las métricas.</b> Registra vistas e interacciones en al menos dos publicaciones para comparar su engagement.</p>
              : <p><b>Prueba dos aperturas para un mismo tema.</b> El engagement es similar entre tus publicaciones. Compara los resultados de ambas versiones.</p>}
          </li>
          {saves && <li>
            <p><b>Publica una guía breve en formato de {names[saves.label as keyof typeof names].toLowerCase()}.</b> Es el formato con más guardados. Comprueba si la guía supera su media de <b>{format(saves.average)} por publicación</b>.</p>
          </li>}
        </ol>
      </div>
    </section>
  </div>
}

export default memo(PublicationInsights)
