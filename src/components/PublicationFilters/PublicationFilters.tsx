import PublicationMetricGrid from '../PublicationMetricGrid/PublicationMetricGrid'
import Icon, { type IconName } from '../../components/Icon'
import { useDismiss } from '../../lib/useDismiss'
import { useState, useMemo } from 'react'
import PublicationDataCollection from '../PublicationDataCollection/PublicationDataCollection'
import type { PublicationFiltersState, PublicationRecord, PublicationRecordInput } from '../../types/publication'
import './publication-filters.css'

const formats: Array<{ label: string, value: PublicationFiltersState['format'], icon: IconName }> = [{ label: 'Todas', value: 'all', icon: 'grid' }, { label: 'Reels', value: 'reel', icon: 'video' }, { label: 'Carruseles', value: 'carousel', icon: 'carousel' }, { label: 'Imágenes', value: 'image', icon: 'post' }, { label: 'Historias', value: 'story', icon: 'story' }]

type PublicationFiltersProps = { count:number; filtered:PublicationRecord[]; loading:boolean; filters: PublicationFiltersState, records: PublicationRecord[], onChange: (filters: PublicationFiltersState) => void, onSave: (publication: PublicationRecordInput) => void }

function PublicationFilters({ count, filtered, loading, filters, records, onChange, onSave }: PublicationFiltersProps) {
  const [isManualOpen, setIsManualOpen] = useState(false)
  const applied = [filters.search?.trim(), filters.format !== 'all', filters.period !== 'all', filters.topic !== 'all'].filter(Boolean).length
  const topics = useMemo(() => [...new Set(records.map(record => record.topic).filter(Boolean))], [records])

  const panel = useDismiss<HTMLElement>(isManualOpen, () => setIsManualOpen(false))
  return (
    <section ref={panel} className="publication-filters" aria-label="Filtros de publicaciones">
      <div className="publication-filters__heading"><span className="publication-filters__heading-icon" aria-hidden="true"><Icon name="search"/></span><div><h2>Explora tus publicaciones</h2><p role="status">{loading ? 'Cargando publicaciones…' : applied ? filtered.length + (filtered.length === 1 ? ' coincidencia' : ' coincidencias') + ' de ' + records.length + ' publicaciones' : 'Mostrando ' + count + ' de ' + filtered.length + ' publicaciones'}</p></div><button className="publication-filters__add" type="button" aria-expanded={isManualOpen} aria-controls="publication-manual-form" onClick={() => setIsManualOpen((open) => !open)}>{isManualOpen ? 'Cerrar formulario' : '+ Añadir publicación manualmente'}</button></div>
      <input type="search" aria-label="Buscar por título o tema" placeholder="Buscar por título o tema" value={filters.search ?? ''} onChange={event => onChange({...filters, search:event.target.value})}/>
      <div className="publication-filters__formats" role="group" aria-label="Filtrar por formato">
        {formats.map((format) => <button type="button" aria-pressed={format.value === filters.format} className={format.value === filters.format ? 'publication-filters__format publication-filters__format--active' : 'publication-filters__format'} key={format.value} onClick={() => onChange({ ...filters, format: format.value })}><span aria-hidden="true"><Icon name={format.icon}/></span>{format.label}</button>)}
      </div>
      <div className="publication-filters__selects">
        <label>Período<select value={filters.period} onChange={(event) => onChange({ ...filters, period: event.target.value as PublicationFiltersState['period'] })}><option value="all">Todo el historial</option><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option></select></label>
        <label>Tema<select value={filters.topic} onChange={(event) => onChange({ ...filters, topic: event.target.value })}><option value="all">Todos los temas</option>{topics.map((topic) => <option value={topic} key={topic}>{topic}</option>)}</select></label>
        <label>Ordenar por<select value={filters.sort} onChange={(event) => onChange({ ...filters, sort: event.target.value as PublicationFiltersState['sort'] })}><option value="recent">Más recientes</option><option value="views">Más visualizaciones</option><option value="engagement">Mayor engagement</option><option value="saves">Más guardados</option><option value="shares">Más compartidos</option></select></label>
      </div>
      {(applied > 0 || filters.sort !== 'recent') && <div className="filter-feedback">
        <span>{applied === 0 ? 'Orden personalizado' : applied === 1 ? '1 filtro activo' : applied + ' filtros activos'}</span>
        <button type="button" onClick={() => {
          onChange({ search: '', format: 'all', period: 'all', topic: 'all', sort: 'recent' })
          panel.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus({ preventScroll: true })
        }}><Icon name="close" size={16}/>Restablecer filtros y orden</button>
      </div>}
      {!loading && <PublicationMetricGrid records={filtered}/>}
      <div hidden={!isManualOpen}><PublicationDataCollection onSave={onSave} /></div>
    </section>
  )
}

export default PublicationFilters
