import type { RadarAccount } from '../../context/AccountContext'
import type { PublicationRecord } from '../../types/publication'
import './radar-overview.css'

type RadarOverviewProps = { account: RadarAccount, records: PublicationRecord[] }

function RadarOverview({ account, records }: RadarOverviewProps) {
  const hasEnoughData = records.length >= 3

  return (
    <section className="radar-overview" aria-label="Estado del Radar">
      <div className="radar-overview__visual" aria-hidden="true"><span className="radar-overview__orbit radar-overview__orbit--outer" /><span className="radar-overview__orbit radar-overview__orbit--middle" /><span className="radar-overview__orbit radar-overview__orbit--inner" /><span className="radar-overview__sweep" /><span className="radar-overview__dot radar-overview__dot--one" /><span className="radar-overview__dot radar-overview__dot--two" /><span className="radar-overview__dot radar-overview__dot--three" /></div>
      <div className="radar-overview__copy">
        <p className="section-kicker">RADAR ESTRATÉGICO</p>
        <h1>Detecta qué probar a continuación.</h1>
        <p>Convertimos las señales de @{account.handle} en decisiones concretas para la próxima semana.</p>
      </div>
      <aside className="radar-overview__live" aria-label="Estado del análisis">
        <span className="radar-overview__live-label"><span aria-hidden="true" />{hasEnoughData ? 'Análisis activo' : 'Recopilando datos'}</span>
        <strong>{records.length} publicación{records.length === 1 ? '' : 'es'} analizada{records.length === 1 ? '' : 's'}</strong>
        <p>{hasEnoughData ? 'Las oportunidades se actualizan con los datos de esta cuenta.' : 'Añade o sincroniza al menos 3 publicaciones para confirmar patrones.'}</p>
      </aside>
    </section>
  )
}

export default RadarOverview
