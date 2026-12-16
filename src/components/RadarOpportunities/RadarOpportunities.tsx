import { Link } from 'react-router-dom'
import type { RadarOpportunity } from '../../lib/radarAnalytics'
import RadarFlipCard from '../RadarFlipCard/RadarFlipCard'
import './radar-opportunities.css'

type RadarOpportunitiesProps = { opportunities: RadarOpportunity[] }

function RadarOpportunities({ opportunities }: RadarOpportunitiesProps) {
  return (
    <section className="radar-opportunities" aria-labelledby="radar-opportunities-title">
      <div className="radar-section-heading">
        <div><p>OPORTUNIDADES PRIORITARIAS</p><h2 id="radar-opportunities-title">Señales que merece la pena explorar</h2></div>
        <span>Calculadas con tu historial</span>
      </div>
      <div className="radar-opportunities__grid">
        {opportunities.map((opportunity, index) => (
          <RadarFlipCard key={opportunity.title} title={opportunity.title} value={opportunity.value} label={opportunity.label} tone={opportunity.tone} illustration={(['format', 'topic', 'time'] as const)[index]}>
            <span>{opportunity.insight}</span><span className="radar-flip__evidence">{opportunity.evidence}</span>
          </RadarFlipCard>
        ))}
      </div>
      <details className="radar-method">
        <summary>Cómo se calculan las señales</summary>
        <p>Comparamos medias entre al menos dos grupos con dos publicaciones por grupo. Si empatan, no elegimos un líder. Las métricas ausentes se excluyen y los ceros registrados cuentan.</p>
        <p>Usamos visualizaciones para los formatos y guardados para los temas manuales. El engagement es el porcentaje de interacciones sobre vistas de cada pieza con vistas positivas. Comparamos los días y las franjas de una hora por separado.</p>
        <Link to="/publicaciones#explorar">Explorar las publicaciones</Link>
      </details>
    </section>
  )
}

export default RadarOpportunities
