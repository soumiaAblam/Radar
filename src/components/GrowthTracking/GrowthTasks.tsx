import { useEffect, useState, type FormEvent } from 'react'
import { readGrowthJournal, updateGrowthJournal, type GrowthJournal, type GrowthTask } from '../../lib/growthJournal'
import './growth-tracking.css'

export function useGrowthJournal(accountId: string) {
  const [journal, setJournal] = useState<GrowthJournal | null>(() => { try { return readGrowthJournal(accountId) } catch { return null } })
  useEffect(() => {
    const refresh = (event: Event) => { if (event instanceof CustomEvent && event.detail?.accountId !== accountId) return; try { setJournal(readGrowthJournal(accountId)) } catch { setJournal(null) } }
    refresh(new Event('refresh'))
    window.addEventListener('radar:growth-journal', refresh); window.addEventListener('storage', refresh)
    return () => { window.removeEventListener('radar:growth-journal', refresh); window.removeEventListener('storage', refresh) }
  }, [accountId])
  return journal
}
export default function GrowthTasks({ accountId }: { accountId: string }) {
  const journal = useGrowthJournal(accountId)
  const [editing, setEditing] = useState<GrowthTask | null>(null)
  const [message, setMessage] = useState('')
  const save = (next: GrowthTask) => {
    try { updateGrowthJournal(accountId, (j) => ({ ...j, tasks: j.tasks.map((t) => t.id === next.id ? next : t), events: [...j.events, { kind: 'tarea', at: next.updatedAt, details: { before: j.tasks.find((t) => t.id === next.id), after: next } }] })); setEditing(null); setMessage('Cambios guardados en este navegador.') }
    catch { setMessage('No se pudieron guardar los cambios ni el historial.') }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); if (!editing?.title.trim() || !editing.description.trim() || !editing.recommendedDate) return; save({ ...editing, title: editing.title.trim(), description: editing.description.trim(), updatedAt: new Date().toISOString() }) }
  return <section className="growth-tasks" aria-labelledby="growth-tasks-title"><h3 id="growth-tasks-title">Qué debemos hacer hoy</h3><p>Revisa las propuestas antes de actuar. Completar una tarea no publica contenido.</p>{message && <p role="status">{message}</p>}{journal === null ? <p role="alert">No se puede leer el historial; tus datos no se han sobrescrito.</p> : !journal.tasks.length ? <p>Todavía no hay tareas. Genera un análisis en «Seguimiento diario» para obtener propuestas.</p> : <div className="growth-tasks__list">{journal.tasks.map((task) => <article key={task.id}><div className="growth-tasks__top"><span>Prioridad {task.priority} · {task.status}</span><span>{task.recommendedDate}</span></div>{editing?.id === task.id ? <form onSubmit={submit}><label>Título<input required maxLength={160} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></label><label>Descripción<textarea required maxLength={600} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></label><label>Prioridad<select value={editing.priority} onChange={(e) => setEditing({ ...editing, priority: e.target.value as GrowthTask['priority'] })}><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option></select></label><label>Fecha recomendada<input type="date" required value={editing.recommendedDate} onChange={(e) => setEditing({ ...editing, recommendedDate: e.target.value })} /></label><div><button type="submit">Guardar</button><button type="button" onClick={() => setEditing(null)}>Cancelar</button></div></form> : <><h4>{task.title}</h4><p>{task.description}</p><p><strong>Justificación:</strong> {task.justification}</p><p><strong>Objetivo relacionado:</strong> {task.goalLabel || 'Sin objetivo específico'}</p><div className="growth-tasks__actions"><button type="button" onClick={() => setEditing(task)}>Editar</button>{task.status !== 'completada' && <button type="button" onClick={() => save({ ...task, status: 'completada', updatedAt: new Date().toISOString() })}>Marcar completada</button>}{task.status !== 'descartada' && <button type="button" onClick={() => save({ ...task, status: 'descartada', updatedAt: new Date().toISOString() })}>Descartar</button>}{task.status !== 'pendiente' && <button type="button" onClick={() => save({ ...task, status: 'pendiente', updatedAt: new Date().toISOString() })}>Reabrir</button>}</div></>}</article>)}</div>}</section>
}
