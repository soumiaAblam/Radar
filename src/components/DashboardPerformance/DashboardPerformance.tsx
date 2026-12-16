import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { datesThrough, followerBalance, interactionCount, interactionKeys, localDateKey, monthlyPublicationCounts, standoutPosts, type DashboardPost } from '../../lib/dashboardAnalytics'
import { useRadarClock } from '../../lib/radarWorkspace'
import type { DailyMetrics } from '../../types/metrics'
import Icon, { type IconName } from '../Icon'
import SectionHeading from '../SectionHeading'
import InteractionsChart from './InteractionsChart'
import { format, date } from './format'
import { PostCard } from './PostSummary'

type Props = { onRetry: () => void; posts: DashboardPost[]; daily: DailyMetrics[]; loading: boolean; error: string }

function MonthlyChart({ posts, now }: { posts: DashboardPost[]; now: Date }) {
  const months = monthlyPublicationCounts(posts, now)
  const max = Math.max(1, ...months.map(m => m.count))
  return <article className="chart-card rhythm">
    <div className="chart-heading"><h3>Tu ritmo de publicación</h3><Icon name="bars" size={24}/></div>
    <div className="chart-meta">Últimos 12 meses</div>
    <div className="rhythm-bars" role="list" aria-label="Publicaciones por mes">
      {months.map(m => {
        const current = m.key === localDateKey(now).slice(0,7)
        return <div key={m.key} role="listitem" aria-current={current ? 'date' : undefined}
          aria-label={`${m.key}, ${m.count} publicaciones${current ? ', mes actual' : ''}`}>
          <div><span style={{ height: m.count / max * 100 + '%' }}><b>{format(m.count)}</b></span></div>
          <span>{m.label}</span>
        </div>
      })}
    </div>
    <p><b>●</b> Mes actual · {now.toLocaleDateString('es-ES',{month:'long',year:'numeric'})}</p>
  </article>
}

function Metric({ name, label, value, caption, partial, title, previous }: {
  previous?: number | null; name: IconName; label: string; value: number | null; caption?: string; partial?: boolean; title?: string
}) {
  const delta = previous != null && value !== null && !partial ? value - previous : null
  return <div className={`overview-value value-${name}`} title={title}>
    <Icon name={name} size={29}/>
    <div><h3>{label}</h3>
      <strong>{value === null && <span className="sr-only">Sin datos</span>}{name === 'users' && value && value > 0 ? '+' : ''}{format(value)}</strong>
      {partial && value !== null && <small>Parcial</small>}
      {delta !== null && <div className="period-delta" data-direction={Math.sign(delta)}>
        {delta === 0 ? 'Sin cambios' : (delta > 0 ? '+' : '−') + format(Math.abs(delta))}
        <span className="sr-only"> respecto al período anterior</span>
      </div>}
      {caption && <p>{caption}</p>}
    </div>
  </div>
}

export default function DashboardPerformance({ posts, daily, loading, error, onRetry }: Props) {
  const [period, setPeriod] = useState('all')
  const now = useRadarClock()
  const today = localDateKey(now)
  const available = useMemo(() => posts.filter(post => !post.publishedAt || new Date(post.publishedAt) <= now), [posts, now])
  const start = period === 'all' ? '' : datesThrough(today, Number(period))
  const filtered = start ? available.filter(p => p.publishedAt && localDateKey(new Date(p.publishedAt)) >= start) : available
  const sum = (values: (number | null)[]) => values.reduce<number | null>((acc, n) => n === null ? acc : (acc ?? 0) + n, null)
  const followers = followerBalance(daily, today, Number(period))
  const previousStart = start && datesThrough(start, Number(period) + 1)
  const previous = previousStart && filtered.length && !error ? available.filter(post => {
    if (!post.publishedAt) return false
    const day = localDateKey(new Date(post.publishedAt))
    return day >= previousStart && day < start
  }) : []
  const compare = previous.length > 0 && available.every(post => post.publishedAt)
  const previousInteractions = compare && previous.every(post => interactionKeys.every(key => post[key] !== null))
    ? sum(previous.map(interactionCount)) : null
  const previousViews = compare && previous.every(post => post.views !== null) ? sum(previous.map(post => post.views)) : null
  const leaders = standoutPosts(available)
  const top = filtered.map(post => ({ post, count: interactionCount(post) ?? 0 }))
    .filter(p => p.count > 0).sort((a,b) => b.count - a.count).slice(0, 3)
  return <>
    <div className="summary-intro">
      <h1>Cada dato cuenta, <em>hagamos que crezca.</em></h1>
      <svg className="growth-art" viewBox="0 0 220 70" fill="none" aria-hidden="true">
        <circle cx="146" cy="27" r="52" stroke="#bfd3fe"/><circle cx="146" cy="27" r="34" stroke="#c6d9fc"/>
        <path className="growth-line" pathLength="1" d="M5 64Q41 58 67 34T116 39T186 14" stroke="#1867e5" strokeWidth="3" strokeLinecap="round"/>
        <path className="growth-tip" d="M169 15l19-2-2 17" stroke="#1867e5" strokeWidth="3" strokeLinecap="round"/>
        <circle cx="70" cy="32" r="6" fill="#dc176c"/><circle cx="133" cy="45" r="5" fill="#00a970"/>
      </svg>
    </div>
    <section aria-labelledby="performance-title">
      <SectionHeading icon="trend" id="performance-title" title="Tu crecimiento en perspectiva">
        <select value={period} onChange={event => setPeriod(event.target.value)} aria-label="Período de rendimiento">
          <option value="all">Todo el historial</option><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option>
        </select>
      </SectionHeading>
      {error && <p className="period-note" role="alert">No se han podido cargar las publicaciones sincronizadas. {error} <button onClick={onRetry}>Reintentar</button></p>}
      {loading ? <p role="status">Cargando los datos de la cuenta…</p> : <>
        {start && <div className="period-note" role="status">
          <strong>{date(start)} – {date(today)}</strong>
          <span>{!filtered.length && !error ? 'Sin publicaciones en estas fechas.' : 'El período se aplica a los indicadores y al podio.'}
          {compare && ' Las diferencias comparan los totales de las publicaciones con los ' + period + ' días anteriores.'}</span>
          <button onClick={() => setPeriod('all')}>Ver todo</button>
        </div>}
        <div className="overview-metrics">
          <Metric name="heart" label="Interacciones" previous={previousInteractions} value={sum(filtered.map(interactionCount))}
            partial={filtered.some(p => interactionKeys.some(key => p[key] === null))}
            caption="Likes, comentarios, guardados y compartidos."/>
          <Metric name="eye" label="Visualizaciones" previous={previousViews} value={sum(filtered.map(p => p.views))} partial={filtered.some(p => p.views === null)}/>
          <Metric name="post" label="Publicaciones" previous={compare ? previous.length : null} value={error && !filtered.length ? null : filtered.length} partial={!!error}/>
          <Metric name="users" label="Saldo de seguidores" caption={followers ? date(followers.from) + ' – ' + date(followers.to) : 'Se necesitan dos registros en fechas distintas.'} value={followers?.net ?? null}
            title={followers ? `Entre lecturas de ${followers.from} y ${followers.to}` : 'Faltan dos lecturas de seguidores en este período'}/>
        </div>
        <div className="overview-charts"><InteractionsChart posts={available} now={now}/><MonthlyChart posts={available} now={now}/></div>
      </>}
    </section>
    <section aria-labelledby="featured-title">
      <SectionHeading icon="trophy" id="featured-title" title="Contenido que deja huella">
        <Link to="/publicaciones#explorar">Ver publicaciones <Icon name="arrow"/></Link>
      </SectionHeading>
      {loading ? <p role="status">Cargando publicaciones…</p> : top.length ?
        <div className="feed-grid">{top.map(({post}, i) => <PostCard key={post.id} post={post} rank={i+1}/>)}</div>
        : <p className="rr-empty">Aún no hay publicaciones con interacciones para el ranking.</p>}
    </section>
    <section aria-labelledby="stars-title">
      <SectionHeading icon="star" id="stars-title" title="Las estrellas del feed"><span className="feed-scope">Todo el historial</span></SectionHeading>
      {!loading && (leaders.length ? <div className="feed-grid">{leaders.map(({post,reasons}) =>
        <PostCard key={post.id} post={post} reasons={reasons}/>)}</div>
        : <p className="rr-empty">Aún no hay publicaciones destacadas por comentarios, visualizaciones o likes.</p>)}
    </section>
  </>
}
