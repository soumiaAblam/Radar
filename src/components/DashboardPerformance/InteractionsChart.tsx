import { useMemo, useState } from 'react'
import { chartData, compareToAverage, localDateKey, type DashboardPost } from '../../lib/dashboardAnalytics'
import { date, format } from './format'
import { PostSummary, Preview } from './PostSummary'
import { useDismiss } from '../../lib/useDismiss'
import Icon from '../Icon'

const monthLabel = (month: string) => new Date(month + '-01T12:00:00').toLocaleDateString('es-ES', { month:'long', year:'numeric' })
const ranges = ['1 día', '3 días', '1 semana', '2 semanas', '3 semanas']
const signed = (n: number) => (n > 0 ? '+' : '') + format(n)

export default function InteractionsChart({ posts, now }: { posts: DashboardPost[]; now: Date }) {
  const [period, setPeriod] = useState('all')
  const [reference, setReference] = useState('')
  const [selected, setSelected] = useState('')
  const today = localDateKey(now)
  const end = reference || today
  const { points, months, average, partial, missing, start } = useMemo(() =>
    chartData(posts, now, period, end), [posts, now, period, end])
  const active = points.find(p => p.post.id === selected)
  const detail = useDismiss<HTMLDivElement>(!!active, () => setSelected(''))
  const difference = active && compareToAverage(active.total, average)
  const max = points.reduce((v,p) => Math.max(v,p.total), 1)
  const first = points[0]?.date, last = points.at(-1)?.date
  const dates = start ? [start, end] : [first,last]
  const label = [...new Set(dates.filter(Boolean))].map(d => date(d + 'T12:00:00')).join(' – ')
  const positions = points.map((point,i) => ({
    x: (i + .5) * 100 / points.length, y: 100 - point.total * 100 / max,
  }))
  const line = positions.map(p => p.x + ',' + p.y).join(' ')
  const step = Math.min(5, Math.max(2, Math.ceil(points.length / 6)))
  return <article className="chart-card" aria-labelledby="interactions-chart">
    <div className="chart-heading"><h3 id="interactions-chart">Interacciones por publicación</h3>
      <select aria-label="Período de publicaciones de la gráfica" value={period}
        onChange={event => { setPeriod(event.target.value); setSelected('') }}>
        <option value="all">Todo el histórico disponible</option>
        {[1,3,7,14,21].map((days,i) => <option key={days} value={days}>{ranges[i]}</option>)}
        {months.length > 0 && <optgroup label="Mes de publicación">{months.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}</optgroup>}
      </select>
    </div>
    <div className="chart-meta">
      {start && <label>Hasta <input type="date" max={today} value={end} onChange={event => { setReference(event.target.value); setSelected('') }}/></label>}
      {label && <span>Fecha de publicación · {label}</span>}
    </div>
    <div className="chart-facts" aria-live="polite">
      <span><b>{format(points.length)}</b> {points.length === 1 ? 'publicación' : 'publicaciones'}</span>
      <span>Media <b>{format(average)}</b></span>
    </div>
    <div ref={detail}>
      {points.length ? <div className="chart-layout">
        <div className="chart-scale" aria-hidden="true"><span>{format(max)}</span><span>{format(max/2)}</span><span>0</span></div>
        <div className="chart-scroll">
          <div className="plot" role="group" aria-label="Interacciones acumuladas por publicación, en orden cronológico. Usa las flechas, Inicio o Fin para moverte y pulsa Intro para ver el detalle." style={{minWidth: points.length * 28}}>
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#ea468d" stopOpacity=".22"/><stop offset="1" stopColor="#ea468d" stopOpacity="0"/></linearGradient></defs>
              <polygon points={`${positions[0].x},100 ${line} ${positions.at(-1)!.x},100`} fill="url(#wash)"/>
              <polyline points={line} stroke="#c70b64" fill="none" strokeWidth="2.3" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>
            </svg>
            {average !== null && <div className="plot-average" style={{bottom: average / max * 100 + '%'}}/>}
            {points.map(({post,total},i) => <button type="button" className="plot-point" key={post.id}
              style={{ left: positions[i].x + '%', top: positions[i].y + '%' }}
              tabIndex={(active ? active.post.id === post.id : i === 0) ? 0 : -1}
              aria-pressed={active?.post.id === post.id}
              title={`${post.title} · ${format(total)}`}
              aria-label={`${date(post.publishedAt)}, ${post.title}, ${total} interacciones`}
              onClick={() => setSelected(selected === post.id ? '' : post.id)}
              onKeyDown={e => {
                const group = e.currentTarget.parentElement
                if (!group || !['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return
                e.preventDefault()
                const next = e.key === 'Home' ? group.querySelector('button')
                  : e.key === 'End' ? group.querySelector('button:last-of-type')
                  : e.key === 'ArrowLeft' ? e.currentTarget.previousElementSibling : e.currentTarget.nextElementSibling
                if (next instanceof HTMLButtonElement) next.focus()
              }}/>)}
            {points.map((p,i) => (i % step === 0 || i === points.length-1) && (points.length === 1 || i === points.length-1 || points.length - i > 2 || points.length < 3)
              ? <small key={p.post.id} style={{left:positions[i].x + '%'}}>{p.date.slice(8)}/{p.date.slice(5,7)}</small> : null)}
          </div>
        </div>
      </div> : <p className="chart-empty">Sin interacciones disponibles para este período.</p>}
      {active && difference && <div className="point-detail" role="region" aria-label="Publicación seleccionada" aria-live="polite">
        <button aria-label="Cerrar detalle" onClick={() => setSelected('')}><Icon name="close"/></button>
        <Preview key={active.post.id} post={active.post}/><PostSummary post={active.post} detail/>
        <div className="point-comparison">
          <b>{format(active.total)} interacciones acumuladas</b>
          <span>{difference.difference === 0 ? 'En la media' : difference.difference > 0 ? 'Por encima de la media' : 'Por debajo de la media'} · {signed(difference.difference)} interacciones · {difference.percent === null ? 'Porcentaje no aplicable' : signed(difference.percent) + ' %'}</span>
          {active.post.syncedAt && <small>Métricas actualizadas el {new Date(active.post.syncedAt).toLocaleString('es-ES')}</small>}
        </div>
      </div>}
    </div>
    {(partial || missing > 0) && <small>{partial && 'Totales parciales según las métricas disponibles. '}{missing > 0 && `Sin datos de interacción: ${missing}.`}</small>}
    <p>Las interacciones se refieren a likes, comentarios, guardados y compartidos.</p>
  </article>
}
