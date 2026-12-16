import { useEffect, useState } from 'react'
import type { RadarAccount } from '../../context/AccountContext'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import RadarFlipCard from '../RadarFlipCard/RadarFlipCard'
import './ai-radar-diagnosis.css'

type Diagnosis = {
  executiveSummary: string
  dataQuality: 'insufficient' | 'limited' | 'ready'
  dataNote: string
  keyFinding: { title: string, finding: string, evidence: string }
  opportunities: Array<{ title: string, insight: string, evidence: string, priority: 'alta' | 'media' }>
  alerts: Array<{ title: string, detail: string, severity: 'info' | 'attention' }>
  experiments: Array<{ title: string, description: string, metric: string, expectedSignal: string }>
}

type Props = { account: RadarAccount, recordsCount: number; metricsPending:boolean }

function formatDate(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year:'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

function AiRadarDiagnosis({ account, recordsCount, metricsPending }: Props) {
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null)
  const [generatedAt, setGeneratedAt] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const [reading, setReading] = useState(account.source === 'instagram' && account.level === 'advanced')
  const [readFailed, setReadFailed] = useState(false)
  const [revision, retry] = useState(0)
  useEffect(() => {
    let active = true
    if (account.source !== 'instagram' || account.level !== 'advanced') return () => { active = false }

    const loadSavedDiagnosis = async () => {
      try {
        await ensureDemoSession()
        const { data, error: queryError } = await supabase
          .from('weekly_diagnoses')
          .select('analysis, generated_at')
          .eq('account_id', account.id)
          .eq('status', 'ready')
          .order('generated_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (queryError) throw queryError
        if (active && data?.analysis) {
          setDiagnosis(data.analysis as Diagnosis)
          setGeneratedAt(data.generated_at)
        }
      } catch {
        if (active) setReadFailed(true)
      } finally {
        if (active) setReading(false)
      }
    }
    void loadSavedDiagnosis()
    return () => { active = false }
  }, [account.id, account.source, account.level, revision])

  const generate = async () => {
    setIsLoading(true)
    setError('')
    try {
      await ensureDemoSession()
      const { data, error: invokeError } = await supabase.functions.invoke('instagram-ai-diagnosis', {
        body: { accountId: account.id, force: Boolean(diagnosis) },
      })
      if (invokeError) throw invokeError
      if (data?.error) throw new Error(data.error)
      setReadFailed(false)
      setDiagnosis(data.diagnosis as Diagnosis)
      setGeneratedAt(data.generatedAt ?? null)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se ha podido generar el análisis.')
    } finally {
      setIsLoading(false)
    }
  }

  if (account.source === 'demo') {
    return (
      <section className="ai-radar ai-radar--setup" aria-labelledby="ai-radar-title">
        <div><p className="section-kicker">AGENTE IA</p><h2 id="ai-radar-title">Análisis personalizado</h2><p>Conecta una cuenta profesional de Instagram y sincroniza sus publicaciones para activar el análisis con IA.</p></div>
        <span className="ai-radar__badge">Disponible para cuentas conectadas</span>
      </section>
    )
  }

  if (account.level === 'basic') {
    return (
      <section className="ai-radar ai-radar--setup" aria-labelledby="ai-radar-title">
        <div><p className="section-kicker">AGENTE IA</p><h2 id="ai-radar-title">Análisis avanzado no activado</h2><p>@{account.handle} está conectada como cuenta básica. Sin Facebook, Instagram no facilita las métricas de alcance e impresiones necesarias para un diagnóstico fiable.</p></div>
        <span className="ai-radar__badge">Disponible con cuenta avanzada</span>
      </section>
    )
  }

  return (
    <section className="ai-radar" aria-labelledby="ai-radar-title">
      <header className="ai-radar__header">
        <div>
          <h2 id="ai-radar-title">Tu lectura estratégica personalizada</h2>
          <p>Gemini analiza las publicaciones sincronizadas de @{account.handle} y propone acciones para tu cuenta.</p>
        </div>
        <button type="button" className="ai-radar__button" onClick={() => void generate()} disabled={isLoading || reading || metricsPending || recordsCount === 0}>
          {isLoading ? 'Analizando datos…' : diagnosis ? 'Actualizar análisis con IA' : 'Generar análisis con IA'}
        </button>
      </header>

      {reading && <p className="ai-radar__notice" role="status">Consultando el último análisis…</p>}
      {readFailed && <p className="ai-radar__error" role="alert">No se pudo consultar el análisis guardado. <button disabled={isLoading} onClick={() => {
        setReading(true)
        setReadFailed(false)
        retry(n => n + 1)
      }}>Reintentar</button></p>}
      {isLoading && <p role="status" className="ai-radar__notice">Analizando las métricas de tu cuenta…</p>}
      {diagnosis && <div className="radar-snapshot" role="status">
        <strong data-quality={diagnosis.dataQuality}>{diagnosis.dataQuality === 'ready' ? 'Datos listos' : diagnosis.dataQuality === 'limited' ? 'Muestra limitada' : 'Datos insuficientes'}</strong>
        <span>Último análisis{formatDate(generatedAt) ? ' · ' + formatDate(generatedAt) : ' · Fecha no disponible'}</span>
        <small>Al sincronizar, las señales cambian. La lectura de IA se actualiza cuando la solicitas.</small>
      </div>}
      {!metricsPending && recordsCount === 0 && <p className="ai-radar__notice">Sincroniza publicaciones antes de pedir el análisis.</p>}
      {error && <p className="ai-radar__error" role="alert">{error}</p>}

      {diagnosis ? (
        <div className="ai-radar__result">
          <RadarFlipCard title="Resumen del análisis" illustration="analysis"><span>{diagnosis.executiveSummary}</span><span className="radar-flip__evidence">{diagnosis.dataNote}</span></RadarFlipCard>
          <RadarFlipCard title={diagnosis.keyFinding.title}><span>{diagnosis.keyFinding.finding}</span><span className="radar-flip__evidence">{diagnosis.keyFinding.evidence}</span></RadarFlipCard>
          <div className="ai-radar__columns">
            <div><h3>Oportunidades</h3><div className="ai-radar__flip-list">{diagnosis.opportunities.map((item) => <RadarFlipCard key={`${item.title}-${item.evidence}`} title={item.title}><span>Prioridad {item.priority}</span><span>{item.insight}</span><span className="radar-flip__evidence">{item.evidence}</span></RadarFlipCard>)}</div></div>
            <div><h3>Experimentos sugeridos</h3><div className="ai-radar__flip-list">{diagnosis.experiments.map((item) => <RadarFlipCard key={`${item.title}-${item.metric}`} title={item.title} illustration="experiment"><span>{item.description}</span><span className="radar-flip__evidence">{item.metric} · {item.expectedSignal}</span></RadarFlipCard>)}</div></div>
          </div>
          {diagnosis.alerts.length > 0 && <div className="ai-radar__alerts">{diagnosis.alerts.map((alert) => <RadarFlipCard key={`${alert.title}-${alert.detail}`} title={alert.title} illustration="alert" tone={alert.severity === 'attention' ? 'pink' : undefined}><span>{alert.detail}</span></RadarFlipCard>)}</div>}
        </div>
      ) : !metricsPending && !reading && !readFailed && !isLoading && recordsCount > 0 && <p className="ai-radar__empty">Todavía no hay una lectura guardada. Puedes consultar las señales y pruebas sin generar un análisis.</p>}
    </section>
  )
}

export default AiRadarDiagnosis
