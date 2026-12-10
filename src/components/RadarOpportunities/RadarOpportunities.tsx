import type { RadarOpportunity } from '../../lib/radarAnalytics'
import RadarFlipCard from '../RadarFlipCard/RadarFlipCard'
import './radar-opportunities.css'

type RadarOpportunitiesProps = { opportunities: RadarOpportunity[] }

function RadarOpportunities({ opportunities }: RadarOpportunitiesProps) {
  return (
    <section className="radar-opportunities" aria-labelledby="radar-opportunities-title">
      <div className="radar-section-heading">
        <div><p>OPORTUNIDADES PRIORITARIAS</p><h2 id="radar-opportunities-title">Señales que merece la pena explorar</h2></div>
        <span>Basado en publicaciones y métricas</span>
      </div>
      <div className="radar-opportunities__grid">
        {opportunities.map((opportunity, index) => (
          <RadarFlipCard key={opportunity.title} title={opportunity.title} tone={opportunity.tone} illustration={(['format', 'topic', 'time'] as const)[index]}>
            <span>{opportunity.insight}</span><span className="radar-flip__evidence">{opportunity.evidence}</span>
          </RadarFlipCard>
        ))}
      </div>
    </section>
  )
}

export default RadarOpportunities
