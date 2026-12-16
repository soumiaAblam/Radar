import Icon from '../../components/Icon'
import './library-list.css'
import { Fragment, useState } from 'react'
import { parseDriveUrl, statusNames, type ContentEvent, type ContentItem, type ContentStatus } from '../../lib/contentManagement'
import ContentThumbnail from './ContentThumbnail'

type Props = {
  items: ContentItem[]; events: ContentEvent[]; accountId: string; selected: string[]; busy: boolean; groupFolders?: boolean
  onSelect: (id: string, checked: boolean) => void; onSelectPage: (ids: string[], checked: boolean) => void
  onDetail: (item: ContentItem) => void; onEdit: (item: ContentItem) => void; onDuplicate: (item: ContentItem) => void; onRemove: (item: ContentItem) => void
  onStatus: (item: ContentItem, status: ContentStatus) => void; onChoose: (item: ContentItem) => void; onStartEditing: (item: ContentItem) => void
}
const pageSize = 10
const dateLabel = (value: string | null) => value ? new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)) : '—'

export default function ContentTable(props: Props) {
  const { items, events, accountId, selected, busy } = props
  const [page, setPage] = useState(0)
  const [previousItems, setPreviousItems] = useState(items)
  if (previousItems !== items) {
    setPreviousItems(items)
    setPage(0)
  }
  const current = Math.min(page, Math.max(0, Math.ceil(items.length / pageSize) - 1))
  const visible = items.slice(current * pageSize, (current + 1) * pageSize)
  return <>
    <div className="cm-table-wrap cm-list-wrap"><table className="cm-table cm-list cm-inventory"><thead><tr>
      <th><input ref={node => {
        if (node) node.indeterminate = visible.some(item => selected.includes(item.id)) && !visible.every(item => selected.includes(item.id))
      }} type="checkbox" aria-label="Seleccionar contenidos de esta página" checked={visible.length > 0 && visible.every((item) => selected.includes(item.id))} onChange={(e) => props.onSelectPage(visible.map((item) => item.id), e.target.checked)} /></th>
      <th>Contenido</th><th>Evento y grabación</th><th>Estado</th><th>Fecha prevista</th><th>Acciones</th>
    </tr></thead><tbody>{visible.map((item, index) => {
      const event = events.find((entry) => entry.id === item.event_id)
      const previous = visible[index - 1]
      const showFolder = props.groupFolders && (!previous || previous.drive_folder_path !== item.drive_folder_path || previous.drive_root_folder_id !== item.drive_root_folder_id)
      return <Fragment key={item.id}>{showFolder && <tr className="cm-list-folder"><th colSpan={6} scope="rowgroup"><Icon name="folder"/> {item.drive_folder_path || 'Añadidos manualmente'}</th></tr>}<tr className="cm-record" data-selected={selected.includes(item.id) || undefined}>
        <td><input type="checkbox" aria-label={`Seleccionar ${item.title}`} checked={selected.includes(item.id)} onChange={(e) => props.onSelect(item.id, e.target.checked)} /></td>
        <td><div className="cm-record-info"><button type="button" className="cm-list-preview" aria-label={`Ver detalles de ${item.title}`} onClick={() => props.onDetail(item)}><ContentThumbnail item={item} accountId={accountId} /></button>
          <div><button type="button" className="cm-list-title" onClick={() => props.onDetail(item)}>{item.title}</button>
            {item.description && <span className="cm-record-description" title={item.description}>{item.description}</span>}
            <div className="cm-record-tags">
              {item.topics.map(topic => <span className="cm-topic" key={topic}>{topic}</span>)}
              {item.drive_url && parseDriveUrl(item.drive_url).valid && <a href={item.drive_url} target="_blank" rel="noopener noreferrer">Drive <Icon name="external" size={14}/></a>}
            </div>
          </div>
        </div></td>
        <td>{event ? <><strong>{event.name}</strong>{event.location && <small className="cm-list-location">{event.location}</small>}</> : 'Sin evento'}
          {item.recording_date && <small className="cm-list-location">Grabación · {dateLabel(item.recording_date)}</small>}
        </td>
        <td><select className={`cm-status cm-status--${item.status}`} aria-label={`Estado de ${item.title}`} value={item.status} onChange={(e) => props.onStatus(item, e.target.value as ContentStatus)} disabled={busy}>{Object.entries(statusNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></td>
        <td>{item.scheduled_date ? dateLabel(item.scheduled_date) : <span className="cm-no-date">Sin fecha</span>}{item.scheduled_date && item.scheduled_time && <small className="cm-list-location">{item.scheduled_time.slice(0, 5)}</small>}</td>
        <td><div className="cm-list-actions"><button type="button" onClick={() => props.onEdit(item)} aria-label={'Editar ficha de ' + item.title}><Icon name="edit" size={16}/> Editar</button>
          <details onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
          }} onKeyDown={event => {
            if (event.key === 'Escape') {
              event.currentTarget.open = false
              event.currentTarget.querySelector('summary')?.focus()
            }
          }}><summary aria-label={`Más acciones para ${item.title}`}>⋯</summary><div>{item.status === 'pending' && <button type="button" disabled={busy} onClick={() => props.onChoose(item)}>Planificar en la agenda</button>}{item.status === 'selected' && <button type="button" disabled={busy} onClick={() => props.onStartEditing(item)}>Planificar en la agenda</button>}<button type="button" onClick={() => props.onDuplicate(item)}>Duplicar</button><button type="button" onClick={() => props.onRemove(item)}><Icon name="trash" size={16}/> Eliminar</button></div></details></div></td>
      </tr></Fragment>
    })}</tbody></table></div>
    <div className="cm-list-pagination"><span>Mostrando {current * pageSize + 1}–{Math.min((current + 1) * pageSize, items.length)} de {items.length} contenidos</span><div><button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Anterior</button><span>Página {current + 1} de {Math.ceil(items.length / pageSize)}</span><button type="button" disabled={(current + 1) * pageSize >= items.length} onClick={() => setPage(current + 1)}>Siguiente</button></div></div>
  </>
}
