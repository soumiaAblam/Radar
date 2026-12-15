import Icon from '../../components/Icon'
import { getAverageEngagement } from '../../lib/publicationAnalytics'
import type { PublicationRecord } from '../../types/publication'
import './publication-metric-grid.css'

type PublicationMetricGridProps = { records: PublicationRecord[] }

function PublicationMetricGrid({ records }: PublicationMetricGridProps) {
  const total = (key: 'views' | 'saves' | 'shares') => records.reduce((sum, record) => sum + record[key], 0)
  const metrics = [
    { label: 'Visualizaciones', value: total('views').toLocaleString('es-ES'), icon: 'eye', color: 'blue' },
    { label: 'Engagement', value: `${getAverageEngagement(records).toFixed(1)}%`, icon: 'heart', color: 'pink' },
    { label: 'Guardados', value: total('saves').toLocaleString('es-ES'), icon: 'save', color: 'violet' },
    { label: 'Compartidos', value: total('shares').toLocaleString('es-ES'), icon: 'share', color: 'green' },
  ] as const

  return (
    <section className="publication-metric-grid" aria-label="Resumen de métricas de publicaciones">
      {metrics.map((metric) => (
        <article className={`publication-metric-card publication-metric-card--${metric.color}`} key={metric.label}>
          <div className="publication-metric-card__heading"><span className="publication-metric-card__icon" aria-hidden="true"><Icon name={metric.icon}/></span><span>{metric.label}</span></div>
          <strong>{records.length ? metric.value : '—'}</strong>
          <small>{records.length ? `${records.length} publicaciones registradas` : 'Sin datos todavía'}</small>
        </article>
      ))}
    </section>
  )
}

export default PublicationMetricGrid
