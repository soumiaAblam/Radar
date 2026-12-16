import { useDismiss } from '../../lib/useDismiss'
import Icon from '../../components/Icon'
import { useState, type FormEvent } from 'react'
import { audienceFields, type AudienceProfile } from '../../lib/audienceStrategy'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import type { RadarAccount } from '../../context/AccountContext'
import type { AudienceMetrics } from '../../types/audience'

type Plan = { summary:string; limitations:string; steps:{ title:string; action:string; measure:string }[] }
type Props = { active: boolean; profile: AudienceProfile; onSave: (profile: AudienceProfile) => void; account:RadarAccount; latest?:AudienceMetrics }

export default function AudienceStrategy({ active, profile, onSave, account, latest }: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(profile)
  const [message, setMessage] = useState('')
  const [result, setResult] = useState<{ plan:Plan; signature:string } | null>(null)
  const [planLoading, setPlanLoading] = useState(false), [planError, setPlanError] = useState('')
  const dirty = JSON.stringify(profile) !== JSON.stringify(draft)
  const dismissRef = useDismiss<HTMLFormElement>(editing && active, () => setEditing(false))
  const filled = audienceFields.filter(({ key }) => profile[key].trim())
  const defined = editing ? audienceFields.filter(({ key }) => draft[key].trim()).length : filled.length
  const signature = JSON.stringify({ profile, latest })
  const plan = result?.signature === signature ? result.plan : null
  const generatePlan = async () => {
    setPlanLoading(true); setPlanError('')
    try {
      await ensureDemoSession()
      const { data, error } = await supabase.functions.invoke('instagram-audience-analysis', { body:{ mode:'plan', accountId:account.id, profile, audience:latest ?? null } })
      if (error) {
        const detail = 'context' in error && error.context instanceof Response ? await error.context.json().catch(() => null) : null
        throw new Error(detail?.error || 'No se ha podido generar el plan. Comprueba la configuración de IA.')
      }
      if (data?.error) throw new Error(data.error)
      if (!data?.plan || !Array.isArray(data.plan.steps) || !data.plan.steps.length) throw new Error('El servicio aún no ha devuelto un plan. Comprueba que la función de audiencia esté actualizada.')
      setResult({ plan:data.plan as Plan, signature })
    } catch (cause) { setPlanError(cause instanceof Error ? cause.message : 'No se ha podido generar el plan.') }
    finally { setPlanLoading(false) }
  }
  const save = (event: FormEvent) => {
    event.preventDefault()
    try { onSave(draft); setEditing(false); setMessage('Perfil guardado en este navegador.') }
    catch { setMessage('No se ha podido guardar el perfil en este navegador.') }
  }
  return <section className="aud-card aud-target" aria-labelledby="aud-target-title">
    <div className="aud-section-head"><div><h2 id="aud-target-title">Audiencia deseada</h2></div>
      {!editing && <button className="aud-button aud-button--outline" type="button" onClick={() => { setMessage(''); setEditing(true) }}><Icon name={filled.length ? 'edit' : 'plus'}/> {dirty ? 'Continuar edición' : filled.length ? 'Editar perfil' : 'Definir perfil'}</button>}</div>
    {(editing || filled.length > 0) && <div className="aud-completion">
      <div aria-hidden="true">{audienceFields.map(({ key }, i) => <i key={key} data-filled={i < defined}/>)}</div>
      <span role="status">{defined} de {audienceFields.length} campos definidos</span>
      {editing && <small>Completa solo los que conozcas.</small>}
    </div>}
    {editing ? <form className="aud-profile-form" ref={dismissRef} onSubmit={save}>
      {audienceFields.map(({ key, label, placeholder }) => <label key={key}>{label}<textarea rows={2} maxLength={500} placeholder={placeholder} value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} /></label>)}
      <div className="aud-form-actions"><button className="aud-button" type="submit">Guardar perfil</button><button className="aud-button aud-button--outline" type="button" onClick={() => {
        if (dirty && !window.confirm('¿Descartar los cambios del perfil?')) return
        setDraft(profile)
        setEditing(false)
      }}>Cancelar</button></div>
    </form> : filled.length ? <div className="aud-profile-grid">{audienceFields.map(({ key, label }) => <div key={key}><span>{label}</span><strong>{profile[key] || 'Sin definir'}</strong></div>)}</div> : <div className="aud-empty aud-empty--pink"><span aria-hidden="true"><Icon name="sparkle"/></span><div><strong>Tu perfil estratégico empieza aquí</strong><p>Añade edad, ubicación, intereses y necesidades para poder contrastarlos con los datos reales disponibles.</p></div></div>}
    {dirty && !editing && <p role="status" className="aud-footnote">Cambios pendientes de guardar. Puedes continuar la edición.</p>}
    {message && <p className="aud-footnote" role="status">{message}</p>}
    <div className="aud-target-plan"><div className="aud-target-plan__head"><div><h3>Cómo llegar a esta audiencia</h3><p>Recibe una propuesta de etapas y acciones para poner a prueba.</p></div><button className="aud-button" type="button" disabled={!filled.length || account.source !== 'instagram' || planLoading || editing} onClick={() => void generatePlan()}>{planLoading ? 'Preparando plan…' : plan ? 'Actualizar plan con IA' : <> <Icon name="sparkle"/> Crear plan con IA</>}</button></div>
      <p className="aud-target-plan__privacy">Para crear el plan, Gemini recibe tu perfil, el último registro manual y métricas de hasta 40 publicaciones. Sin contraseñas ni tokens.</p>
      {account.source !== 'instagram' ? <p className="aud-target-plan__notice">Selecciona una cuenta de Instagram conectada para generar el plan.</p> : !filled.length ? <p className="aud-target-plan__notice">Define y guarda primero tu audiencia deseada.</p> : null}
      {planLoading && <p className="aud-target-plan__notice" role="status">Analizando el perfil y preparando las etapas…</p>}
      {planError && <p className="aud-error" role="alert">{planError}</p>}
      {result && !plan && !planLoading && <p className="aud-target-plan__notice">El perfil o los datos han cambiado. Actualiza el plan para tenerlos en cuenta.</p>}
      {plan && <div className="aud-target-plan__result" aria-live="polite">{plan.summary && <p className="aud-target-plan__summary">{plan.summary}</p>}<ol>{plan.steps.map((step, index) => <li key={`${step.title}-${index}`}><span className="aud-target-plan__number" aria-hidden="true">{index + 1}</span><div><h4>{step.title}</h4><p>{step.action}</p><p className="aud-target-plan__measure"><strong>Cómo comprobarlo:</strong> {step.measure}</p></div></li>)}</ol>{plan.limitations && <p className="aud-target-plan__limitations">{plan.limitations}</p>}<p className="aud-target-plan__privacy">Son propuestas orientativas, no garantías de resultados. El plan permanece en esta pantalla hasta que se recarga.</p></div>}
    </div>
  </section>
}
