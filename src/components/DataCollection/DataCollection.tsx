import SectionHeading from '../SectionHeading'
import Icon from '../Icon'
import { useDismiss } from '../../lib/useDismiss'
import { localDateKey } from '../../lib/dashboardAnalytics'
import { useState, type FormEvent } from 'react'
import type { DailyMetrics } from '../../types/metrics'
import './data-collection.css'

type DataCollectionProps = {
  records: DailyMetrics[]
  onSave: (metrics: DailyMetrics) => void
}

const fields: Array<{ key: Exclude<keyof DailyMetrics, 'date'>; label: string }> = [
  { key: 'followers', label: 'Seguidores' },
  { key: 'reach', label: 'Alcance' },
  { key: 'views', label: 'Visualizaciones' },
  { key: 'likes', label: 'Likes' },
  { key: 'saves', label: 'Guardados' },
  { key: 'shares', label: 'Compartidos' },
  { key: 'publications', label: 'Publicaciones' },
  { key: 'reels', label: 'Reels' },
  { key: 'carousels', label: 'Carruseles' },
  { key: 'stories', label: 'Historias' },
]

const emptyMetrics: DailyMetrics = {
  date: localDateKey(new Date()), followers: 0, reach: 0, views: 0, likes: 0, saves: 0, shares: 0, publications: 0, reels: 0, carousels: 0, stories: 0,
}

function DataCollection({ records, onSave }: DataCollectionProps) {
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [metrics, setMetrics] = useState<DailyMetrics>(() => records.find(r => r.date === emptyMetrics.date) ?? emptyMetrics)
  const [message, setMessage] = useState('')

  const panel = useDismiss(isFormOpen, () => setIsFormOpen(false))
  const saveMetrics = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      onSave(metrics)
      setMessage('Registro guardado para el ' + metrics.date + '.')
    } catch { setMessage('No se pudo guardar el registro. Comprueba el almacenamiento del navegador.') }
  }

  return (
    <section ref={panel} className="manual-entry" aria-labelledby="data-collection-title">
      <SectionHeading icon="register" id="data-collection-title" title="Registrar métricas manualmente">
        <button type="button" className="premium-action" onClick={() => setIsFormOpen(!isFormOpen)} aria-expanded={isFormOpen}>
          <Icon name={isFormOpen ? 'close' : 'plus'}/>{isFormOpen ? 'Cerrar registro' : 'Registrar métricas manualmente'}
        </button>
      </SectionHeading>
      {isFormOpen && (
        <form className="data-collection__form" onSubmit={saveMetrics}>
          <p>Introduce los totales del día y el número de seguidores al cierre. Guardar sustituye el registro de esa fecha.</p>
          <label>Fecha<input type="date" value={metrics.date} onChange={(event) => setMetrics(records.find(record => record.date === event.target.value) ?? { ...emptyMetrics, date: event.target.value })} required /></label>
          <div className="data-collection__fields">
            {fields.map((field) => <label key={field.key}>{field.label}<input type="number" min="0" value={metrics[field.key]} onChange={(event) => setMetrics((current) => ({ ...current, [field.key]: Number(event.target.value) }))} required /></label>)}
          </div>
          <button type="submit">Guardar métricas del día</button>
        </form>
      )}
      {message && <p className="data-collection__message" role="status">{message} </p>}
    </section>
  )
}

export default DataCollection
