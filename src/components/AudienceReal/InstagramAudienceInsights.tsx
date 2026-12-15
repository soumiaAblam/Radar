import Icon, { type IconName } from '../../components/Icon'
import { useState } from 'react'
import type { RadarAccount } from '../../context/AccountContext'
import { ensureDemoSession, supabase } from '../../lib/supabase'

type Group = 'followers' | 'reached' | 'engaged'
type Breakdown = 'age' | 'gender' | 'city' | 'country'
type Entry = { group: Group; breakdown: Breakdown; values: { label: string; value: number }[] | null; errorCode: number | null }
type Result = { entries: Entry[]; fetchedAt: string }
const groups: { id: Group; label: string }[] = [{ id: 'followers', label: 'Seguidores' }, { id: 'reached', label: 'Personas alcanzadas' }, { id: 'engaged', label: 'Personas que interactúan' }]
const dimensions: { id: Breakdown; label: string; icon: IconName }[] = [{ id: 'age', label: 'Edades', icon: 'calendar' }, { id: 'gender', label: 'Género', icon: 'users' }, { id: 'city', label: 'Ciudades', icon: 'pin' }, { id: 'country', label: 'Países', icon: 'globe' }]
const names: Record<string, string> = { F: 'Mujeres', M: 'Hombres', U: 'No especificado', female: 'Mujeres', male: 'Hombres', unknown: 'No especificado' }

export default function InstagramAudienceInsights({ account }: { account: RadarAccount }) {
  const [group, setGroup] = useState<Group>('followers')
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const load = async () => {
    setLoading(true); setError('')
    try {
      await ensureDemoSession()
      const { data, error: requestError } = await supabase.functions.invoke('instagram-audience-insights', { body: { accountId: account.id } })
      if (requestError) {
        const detail = 'context' in requestError && requestError.context instanceof Response ? await requestError.context.json().catch(() => null) : null
        throw new Error(detail?.error || 'No se pudieron consultar las estadísticas de Instagram.')
      }
      if (!data || !Array.isArray(data.entries)) throw new Error('Instagram no devolvió una respuesta válida.')
      setResult(data as Result)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los datos.') }
    finally { setLoading(false) }
  }
  return <section className="aud-instagram" aria-labelledby="aud-instagram-title">
    <div className="aud-instagram__head"><div><span className="aud-instagram__eyebrow">INSTAGRAM · DATOS AGREGADOS</span><h3 id="aud-instagram-title">Conoce a tu comunidad</h3><p>Compara quién te sigue, a quién llegas y quién interactúa.</p></div><button className="aud-button" type="button" disabled={loading || account.source !== 'instagram'} onClick={() => void load()}><Icon name="sync"/> {loading ? 'Consultando Instagram…' : result ? 'Actualizar datos' : 'Cargar datos de Instagram'}</button></div>
    {account.source !== 'instagram' && <p className="aud-instagram__message">Selecciona una cuenta de Instagram conectada para consultar sus estadísticas.</p>}
    {error && <p className="aud-error" role="alert">{error}</p>}
    {loading && <p className="aud-instagram__message" role="status">Consultando datos agregados en Meta…</p>}
    {result && <><div className="aud-instagram__tabs" role="group" aria-label="Grupo de audiencia">{groups.map((item) => <button key={item.id} type="button" aria-pressed={group === item.id} onClick={() => setGroup(item.id)}>{item.label}</button>)}</div><p className="aud-instagram__period">Datos del mes actual facilitados por Meta · Consultados el {new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(result.fetchedAt))}</p><div className="aud-instagram__grid">{dimensions.map((dimension) => {
      const entry = result.entries.find((item) => item.group === group && item.breakdown === dimension.id)
      const values = entry?.values ?? []
      const max = Math.max(...values.map((item) => item.value), 1)
      return <article className="aud-instagram__dimension" key={dimension.id}><h4><span aria-hidden="true"><Icon name={dimension.icon}/></span>{dimension.label}</h4>{values.length ? <ul>{values.slice(0, 6).map((item) => <li key={item.label}><div><span>{names[item.label] || item.label}</span><strong>{new Intl.NumberFormat('es-ES').format(item.value)}</strong></div><div className="aud-instagram__track"><i style={{ width: `${item.value / max * 100}%` }} /></div></li>)}</ul> : <p>No disponible para este grupo. Meta puede limitar los datos por permisos o tamaño de audiencia.</p>}</article>
    })}</div><p className="aud-instagram__footnote">Cifras agregadas, no perfiles individuales. La disponibilidad y cobertura pueden variar por cuenta; una métrica no disponible no significa cero.</p></>}
  </section>
}
