import { format, date } from './format'
import { useState } from 'react'
import Icon, { type IconName } from '../Icon'
import type { DashboardPost } from '../../lib/dashboardAnalytics'

const formats: Record<string,string> = { reel: 'Reel', image: 'Imagen', carousel: 'Carrusel', story: 'Historia', video: 'Vídeo' }
const stats = {
  likes: ['heart', 'Likes'], comments: ['comment', 'Comentarios'], saves: ['save', 'Guardados'],
  shares: ['share', 'Compartidos'], views: ['eye', 'Visualizaciones'],
} satisfies Record<string, [IconName,string]>
const awards: Record<string,IconName> = { 'Más comentarios':'comment', 'Más visualizaciones':'eye', 'Más likes':'heart' }

export function Preview({ post }: { post: Pick<DashboardPost, 'thumbnail' | 'format'> }) {
  const [failed, setFailed] = useState('')
  return <div className="post-preview">
    {post.thumbnail && /^https:\/\//.test(post.thumbnail) && failed !== post.thumbnail
      ? <img src={post.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(post.thumbnail!)} />
      : <Icon name={post.format === 'reel' ? 'video' : post.format === 'carousel' ? 'carousel' : post.format === 'story' ? 'story' : 'post'} size={34} />}
  </div>
}

export function PostSummary({ post, detail = false }: { post: DashboardPost; detail?: boolean }) {
  const keys: (keyof typeof stats)[] = detail ? ['likes','comments','saves','shares'] : ['likes','comments','views']
  return <div className="post-summary">
    <small>{date(post.publishedAt)} · {formats[post.format] ?? post.format} · {post.source === 'instagram' ? 'Instagram' : 'Manual'}</small>
    <h3>{post.title}</h3>
    <div className="post-stats">{keys.map(key => <span key={key} title={stats[key][1]}>
      <Icon name={stats[key][0]} size={16}/><span className={detail ? '' : 'sr-only'}>{stats[key][1]} </span>
      <b>{format(post[key])}</b>
    </span>)}</div>
  </div>
}

export function PostCard({ post, reasons, rank }: { post: DashboardPost; reasons?: string[]; rank?: number }) {
  return <article className={`feed-card place-${rank ?? 'star'}`}>
    {rank ? <div className="podium"><strong><span className="sr-only">Puesto </span>{rank}</strong>{rank === 1 && <Icon name="trophy" size={26}/>}</div>
      : <div className="awards">{reasons?.map(reason => <strong key={reason} className={`award-${awards[reason]}`}><Icon name={awards[reason]}/>{reason}</strong>)}</div>}
    <Preview post={post}/><PostSummary post={post}/>
  </article>
}
