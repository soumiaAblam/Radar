import { useState, type FormEvent } from 'react'
import type { AudienceMetrics } from '../../types/audience'
import { localDateKey } from '../../lib/dashboardAnalytics'
import './audience-data-collection.css'

type Props = {
  records: AudienceMetrics[]
  onSave: (metrics: AudienceMetrics) => void
}

const groups = [
  { title: 'Seguidores', fields: [
    ['totalFollowers', 'Seguidores actuales'], ['newFollowers', 'Nuevos seguidores'], ['lostFollowers', 'Bajas'],
  ] },
  { title: 'Perfil de la comunidad', fields: [
    ['womenPercentage', 'Mujeres (%)'], ['menPercentage', 'Hombres (%)'], ['topAgeRange', 'Edad principal', '25–34'],
    ['topCountry', 'País principal', 'España'], ['topCity', 'Ciudad principal', 'Madrid'],
  ] },
  { title: 'Mayor actividad', fields: [
    ['peakDay', 'Día de mayor actividad', 'Miércoles'], ['peakTime', 'Hora de mayor actividad', '19:00–21:00'],
  ] },
] as const

type Draft = Partial<Record<keyof AudienceMetrics, string>>

export default function AudienceDataCollection({ records, onSave }: Props) {
  const [date, setDate] = useState(() => localDateKey(new Date()))
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [message, setMessage] = useState('')
  const saved = records.find(record => record.date === date)

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (key: keyof AudienceMetrics) => String(form.get(key) ?? '').trim()
    try {
      onSave({
        date, totalFollowers: Number(value('totalFollowers')), newFollowers: Number(value('newFollowers')),
        lostFollowers: Number(value('lostFollowers')), womenPercentage: Number(value('womenPercentage')),
        menPercentage: Number(value('menPercentage')), topAgeRange: value('topAgeRange'),
        topCountry: value('topCountry'), topCity: value('topCity'), peakDay: value('peakDay'), peakTime: value('peakTime'),
      })
      setDrafts(current => ({ ...current, [date]: {} }))
      setMessage('Estadísticas guardadas en este navegador.')
    } catch {
      setMessage('No se pudieron guardar los datos. Comprueba el almacenamiento del navegador.')
    }
  }

  return <form className="aud-record" onSubmit={save} onChange={() => setMessage('')}>
    <p>Introduce los datos de las estadísticas de Instagram. Todos los campos son obligatorios.</p>
    <div className="aud-record__date">
      <label>Fecha<input type="date" required value={date} onChange={event => setDate(event.target.value)} /></label>
      {records.length > 0 && <label>Registros guardados
        <select value={saved?.date ?? ''} onChange={event => setDate(event.target.value)}>
          <option value="" disabled>Elige una fecha</option>
          {[...records].reverse().map(record => <option key={record.date} value={record.date}>{record.date.split('-').reverse().join('/')}</option>)}
        </select>
      </label>}
    </div>
    {groups.map(group => <fieldset key={group.title} disabled={!date}>
      <legend>{group.title}</legend>
      <div className="aud-record__fields">
        {group.fields.map(([key, label, example]) => {
          const percent = key.endsWith('Percentage')
          return <label key={key}>{label}
            <input name={key} required type={example ? 'text' : 'number'} placeholder={example}
              min={example ? undefined : 0} max={percent ? 100 : undefined} step={percent ? 'any' : undefined}
              pattern={example ? '.*\\S.*' : undefined}
              value={drafts[date]?.[key] ?? saved?.[key] ?? ''}
              onChange={event => {
                const value = event.target.value
                setDrafts(current => ({ ...current, [date]: { ...current[date], [key]: value } }))
              }}/>
          </label>
        })}
      </div>
    </fieldset>)}
    <button className="aud-button" type="submit" disabled={!date}>{saved ? 'Actualizar registro' : 'Guardar datos de audiencia'}</button>
    <p role="status">{message}</p>
  </form>
}
