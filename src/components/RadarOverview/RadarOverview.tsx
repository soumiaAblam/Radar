import './radar-overview.css'

export default function RadarOverview({count,loading,failed,retry}:{count:number; loading:boolean; failed:boolean; retry:()=>void}) {
  const active = count >= 3
  return <section aria-label="Estado del Radar">
    <div className="summary-intro radar-intro">
      <h1>Detecta qué probar <em>a continuación.</em></h1>
      <svg viewBox="0 0 200 70" fill="none" aria-hidden="true">
        <path d="M4 49Q30 8 68 31T144 32T196 19" stroke="#88acd9" strokeDasharray="3 5"/>
        <g transform="translate(113 35)">
          <circle r="31" fill="#e1efff" stroke="#4483de" strokeWidth="1.8"/>
          <circle r="21" stroke="#84ace8"/>
          <circle r="11" stroke="#84ace8"/>
          <g className="radar-intro__sweep">
            <path d="M0 0V-30A30 30 0 0 1 26-15Z" fill="#94c2ff"/>
            <path d="M0 0 26-15" stroke="#145aca" strokeWidth="2.5" strokeLinecap="round"/>
          </g>
          <circle r="3" fill="#145aca"/>
          <circle cx="-16" cy="-10" r="4" fill="#df3980"/>
          <circle cx="10" cy="14" r="4" fill="#078565"/>
        </g>
      </svg>
    </div>
    {loading ? <div className="radar-status" role="status">Cargando publicaciones…</div> :
      failed ? <div className="radar-status" role="alert">
        No se pudieron actualizar las métricas.{count > 0 && ' Se muestran los últimos datos disponibles.'}
        <button type="button" onClick={retry}>Reintentar</button>
      </div> : <div className="radar-status">
      <strong className={active ? 'is-active' : undefined}>{active ? 'Historial disponible' : 'Recopilando datos'}</strong>
      <span>{count} {count === 1 ? 'publicación analizada' : 'publicaciones analizadas'}</span>
      {!active && <span>Añade publicaciones o sincroniza tu cuenta para comparar resultados.</span>}
    </div>}
  </section>
}
