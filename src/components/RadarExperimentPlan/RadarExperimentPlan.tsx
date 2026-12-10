import type { RadarExperiment } from '../../lib/radarAnalytics'
import RadarFlipCard from '../RadarFlipCard/RadarFlipCard'
import './radar-experiment-plan.css'

type RadarExperimentPlanProps = { experiments: RadarExperiment[] }

function RadarExperimentPlan({ experiments }: RadarExperimentPlanProps) {
  return (
    <section className="radar-experiment-plan" aria-labelledby="radar-experiments-title">
      <div className="radar-section-heading"><div><p className="radar-experiment-plan__eyebrow">PLAN DE EXPERIMENTOS</p><h2 id="radar-experiments-title">Tres pruebas para la próxima semana</h2></div><span>Elige una y mide el resultado</span></div>
      <div className="radar-experiment-plan__cards">{experiments.map((experiment, index) => <RadarFlipCard key={experiment.number} title={experiment.title} illustration={(['format', 'topic', 'time'] as const)[index]}><span>{experiment.description}</span><span className="radar-flip__evidence">{experiment.metric}</span></RadarFlipCard>)}</div>
    </section>
  )
}

export default RadarExperimentPlan
