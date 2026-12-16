export default function ContentIntro({demo = false}: {demo?:boolean}) {
  return <section className="summary-intro cm-intro">
    <h1>Gestión de <em>contenidos.</em>{demo && <small> · Demo</small>}</h1>
    <svg viewBox="0 0 220 70" fill="none" aria-hidden="true">
      <g className="cm-waves" stroke="#99bdeb">
        {[0, 6, 12, 18].map(offset => <path key={offset} transform={'translate(0 ' + offset + ')'}
          d="M0 37Q50 2 110 30T244 23" stroke={offset === 6 ? '#efb4d2' : offset === 18 ? '#8fd5bf' : undefined}/>)}
      </g>
      {['#397cea','#dc3882','#185bcb','#088569','#8056c6'].map((color,index) =>
        <g key={color} transform={'translate(' + (35 + index * 39) + ' ' + (index % 2 ? 42 : 29) + ') rotate(-7)'}>
          <g className="cm-video" style={{animationDelay:-index * .85 + 's'}}>
            <rect x="-16" y="-14" width="32" height="28" rx="7" fill="white" stroke={color} strokeWidth="1.5"/>
            <rect x="-16" y="-14" width="32" height="28" rx="7" fill={color} opacity=".12"/>
            <path d="M-4-7 7 0-4 7Z" fill={color}/>
          </g>
        </g>)}
    </svg>
  </section>
}
