import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAccount } from '../../context/AccountContext'
import type { RadarExperiment } from '../../lib/radarAnalytics'
import Icon from '../Icon'
import RadarFlipCard from '../RadarFlipCard/RadarFlipCard'
import './radar-experiment-plan.css'

function savedTrial(key:string):RadarExperiment | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    return value && ['number','title','description','metric'].every(field => typeof value[field] === 'string') ? value : null
  } catch {
    return null
  }
}

export default function RadarExperimentPlan({ experiments }: {experiments:RadarExperiment[]}) {
  const {selectedAccount} = useAccount()
  const key = 'radar:trial:' + selectedAccount.id
  const [trial, setTrial] = useState(() => savedTrial(key))
  const plan = useRef<HTMLDivElement>(null)
  const [message,setMessage] = useState('')
  const [temporary,setTemporary] = useState(false)

  function choose(value:RadarExperiment | null) {
    setTrial(value)
    if (value) requestAnimationFrame(() => plan.current?.focus())
    setMessage('')
    try {
      if (value) sessionStorage.setItem(key,JSON.stringify(value))
      else sessionStorage.removeItem(key)
      setTemporary(false)
    } catch { setTemporary(true) }
  }

  async function copy(value:RadarExperiment) {
    try {
      await navigator.clipboard.writeText([value.title,value.description,value.metric].join('\n'))
      setMessage('Plan copiado')
    } catch { setMessage('Selecciona el texto del plan para copiarlo manualmente.') }
  }

  return (
    <section className="radar-experiment-plan" aria-labelledby="radar-experiments-title">
      <div className="radar-section-heading">
        <h2 id="radar-experiments-title">Tres pruebas para la próxima semana</h2>
        <span>Elige una y mide el resultado</span>
      </div>
      <div className="radar-experiment-plan__cards">
        {experiments.map((experiment,index) => {
          const selected = trial?.title === experiment.title && trial.number === experiment.number && trial.metric === experiment.metric
          return <div key={experiment.number} className="radar-option">
            <RadarFlipCard title={experiment.title} illustration={(['format','topic','time'] as const)[index]}>
              <span>{experiment.description}</span>
              <span className="radar-flip__evidence">{experiment.metric}</span>
            </RadarFlipCard>
            <button type="button" aria-pressed={selected} aria-label={'Elegir prueba ' + experiment.number + ' · ' + experiment.title}
              onClick={() => choose(selected ? null : experiment)}>
              <Icon name={selected ? 'check' : 'target'} size={18}/>{selected ? 'Prueba elegida' : 'Elegir prueba ' + experiment.number}
            </button>
          </div>
        })}
      </div>
      {trial && <div ref={plan} tabIndex={-1} role="region" aria-label="Mi prueba" className="radar-trial">
        <div aria-live="polite">
          <h3>Mi prueba · {trial.title}</h3>
          <p>{trial.description}</p>
          <strong>{trial.metric}</strong>
        </div>
        <div className="radar-trial-actions">
          <button onClick={() => void copy(trial)}>Copiar plan</button>
          <Link to="/publicaciones#estudio">Abrir Estudio <Icon name="arrow" size={17}/></Link>
          <button onClick={() => choose(null)}>Quitar selección</button>
        </div>
        <small role="status">{message || (temporary ? 'La selección solo está disponible en esta vista.' : 'Guardada en esta pestaña para @' + selectedAccount.handle + '. Copia el plan para usarlo en Estudio.')}</small>
      </div>}
    </section>
  )
}
