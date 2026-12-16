import './sources.css'
import { useDismiss } from '../../lib/useDismiss'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import { parseDriveFolder } from '../../lib/contentManagement'
import ContentIcon from './ContentIcon'

export type DriveSource = { folder_id:string; folder_name:string; display_name:string | null; last_synced_at:string | null }
type Source = DriveSource
type Status = { sources:Source[] }
type SyncResult = { imported:number; skipped:number }

async function invoke(body: object) {
  await ensureDemoSession()
  const { data, error } = await supabase.functions.invoke('drive-library', { body })
  if (error) {
    const response = error.context
    if (response && typeof response.json === 'function') {
      let parsed: { error?:unknown } | undefined
      try {
        parsed = await response.json()
      } catch { /* La respuesta puede no contener JSON o ya haberse consumido. */ }
      if (typeof parsed?.error === 'string') throw new Error(parsed.error)
    }
    if (error.name === 'FunctionsFetchError') throw new Error('No se pudo conectar con el servicio de importación. Comprueba tu conexión y que la función de Drive esté desplegada.')
    throw new Error('No se pudo importar la carpeta. Comprueba que el servicio de Drive esté configurado e inténtalo de nuevo.')
  }
  return data
}

export default function DrivePanel({ accountId, available, onSynced, onSourcesChange }: { accountId:string; available:boolean; onSynced:() => Promise<void>; onSourcesChange:(sources:DriveSource[]) => void }) {
  const [status, setStatus] = useState<Status>({ sources:[] })
  const [message, setMessage] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [showFolder, setShowFolder] = useState(false), [folder, setFolder] = useState(''), [name, setName] = useState('')
  const [renaming, setRenaming] = useState<string | null>(null), [renameValue, setRenameValue] = useState('')
  const refresh = useCallback(async () => { const result = await invoke({ action:'status', accountId }) as Status; setStatus(result); onSourcesChange(result.sources) }, [accountId, onSourcesChange])
  useEffect(() => { if (!available) return; let active = true; void invoke({ action:'status', accountId }).then((result) => { if (active) { setStatus(result as Status); onSourcesChange((result as Status).sources) } }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron cargar las carpetas vinculadas.') }); return () => { active = false } }, [accountId, available, onSourcesChange])
  const sync = async (folderId?:string) => {
    const result = await invoke({ action:'sync', accountId, ...(folderId ? { folderId } : {}) }) as SyncResult
    try { await onSynced() } catch { throw new Error('Los vídeos se importaron, pero no se pudo actualizar la pantalla. Recarga la página.') }
    await refresh()
    setMessage(`Importación terminada: ${result.imported} archivos nuevos, ${result.skipped} ya existentes.`)
  }
  const submitFolder = async (event:FormEvent) => {
    event.preventDefault()
    const link = parseDriveFolder(folder)
    if (!link || link.id === 'root') { setError('Introduce un enlace válido de una carpeta de Google Drive.'); return }
    setBusy(true); setError(''); setMessage('')
    try {
      await invoke({ action:'link_folder', accountId, folderId:link.id, resourceKey:link.resourceKey, displayName:name.trim() })
      setFolder(''); setName(''); setShowFolder(false)
      await refresh()
      await sync(link.id)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo importar la carpeta.'); try { await onSynced() } catch { /* Conservamos el error principal. */ } }
    finally { setBusy(false) }
  }
  const syncAll = async () => {
    setBusy(true); setError(''); setMessage('')
    try { await sync() } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo sincronizar.'); try { await onSynced() } catch { /* Conservamos el error principal. */ } }
    finally { setBusy(false) }
  }
  const rename = async (event:FormEvent, source:Source) => {
    event.preventDefault(); if (!renameValue.trim()) { setError('Escribe un nombre para la carpeta.'); return }
    setBusy(true); setError(''); setMessage('')
    try { await invoke({ action:'rename_folder', accountId, folderId:source.folder_id, displayName:renameValue.trim() }); await refresh(); setRenaming(null); setMessage('Nombre actualizado en RADAR. La carpeta de Google Drive no se ha modificado.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo cambiar el nombre.') }
    finally { setBusy(false) }
  }
  const renameRef = useDismiss<HTMLFormElement>(!!renaming, () => {
    if (!busy && window.confirm('¿Descartar el nuevo nombre de la carpeta?')) setRenaming(null)
  })
  const panel = useDismiss<HTMLElement>(showFolder, () => setShowFolder(false))
  return <section ref={panel} className="cm-drive-panel" aria-labelledby="drive-panel-title"><div className="cm-drive-panel__heading">
      <svg className="cm-source-art" viewBox="0 0 64 54" fill="none" aria-hidden="true">
        <path d="M5 45V10Q5 6 9 6H25L32 13H55Q59 13 59 17V45Z" fill="#9fc6ff" stroke="#3677da" strokeWidth="2"/>
        <rect x="14" y="12" width="36" height="30" rx="4" fill="white" transform="rotate(-8 32 27)"/>
        <path d="M3 23Q3 20 7 20H57Q61 20 61 24L58 46Q58 49 54 49H10Q6 49 6 46Z" fill="#3478db"/>
        <path d="M28 27 40 34 28 41Z" fill="white"/>
      </svg><div><h2 id="drive-panel-title">Google Drive</h2><p>{status.sources.length ? 'Vídeos e imágenes de tus carpetas vinculadas' : 'Importa vídeos e imágenes de una carpeta compartida.'}</p></div></div>
    <div className="cm-drive-actions"><button type="button" disabled={!available || busy} aria-expanded={showFolder} aria-controls="drive-folder-form" onClick={() => setShowFolder(!showFolder)}>{showFolder ? 'Cerrar formulario' : '+ Añadir carpeta'}</button><button type="button" disabled={!available || !status.sources.length || busy} className="cm-drive-actions__sync" onClick={() => void syncAll()}>{busy ? 'Procesando…' : 'Sincronizar todas'}</button></div>
    {showFolder && <form id="drive-folder-form" onSubmit={(event) => void submitFolder(event)} className="cm-drive-folder"><label htmlFor="drive-folder-name">Nombre para identificarla en RADAR (opcional)</label><input id="drive-folder-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="Por ejemplo: Eventos de Madrid" /><label htmlFor="drive-folder-url">Enlace de la carpeta compartida</label><p id="drive-folder-help">Puedes agregar carpetas de distintas cuentas. Cada carpeta debe estar compartida con «Cualquier persona con el enlace». Se importan vídeos e imágenes de sus subcarpetas.</p><div><input id="drive-folder-url" aria-describedby="drive-folder-help" value={folder} onChange={(event) => setFolder(event.target.value)} placeholder="https://drive.google.com/drive/folders/…" autoComplete="off" required /><button type="submit" disabled={busy}>{busy ? 'Importando…' : 'Vincular e importar'}</button></div></form>}
    {status.sources.length > 0 && <details className="cm-drive-source-list">
      <summary>Carpetas vinculadas ({status.sources.length})</summary><ul className="cm-drive-sources">{status.sources.map((source) => <li key={source.folder_id}>{renaming === source.folder_id ? <form ref={renameRef} onSubmit={(event) => void rename(event, source)} className="cm-drive-rename"><label>Nombre de la carpeta<input value={renameValue} maxLength={120} onChange={(event) => setRenameValue(event.target.value)} required /></label><button type="submit" disabled={busy}>Guardar</button><button type="button" disabled={busy} onClick={() => setRenaming(null)}>Cancelar</button></form> : <><div className="cm-drive-source__top"><span className="cm-drive-source__icon" aria-hidden="true"><ContentIcon name="folder" /></span><span className="cm-drive-source__badge">Carpeta Drive</span></div><div className="cm-drive-source__body"><strong>{source.display_name || source.folder_name}</strong>{source.display_name && source.display_name !== source.folder_name && <small>Nombre en Drive: {source.folder_name}</small>}</div><div className="cm-drive-source__footer"><small>{source.last_synced_at ? `Sincronizada: ${new Date(source.last_synced_at).toLocaleString('es-ES')}` : 'Sin sincronizar'}</small><button type="button" disabled={busy} onClick={() => { setError(''); setRenaming(source.folder_id); setRenameValue(source.display_name || source.folder_name) }}>Cambiar nombre</button></div></>}</li>)}</ul></details>}
    {message && <p className="cm-alert cm-alert--success" role="status">{message}</p>}{error && <p className="cm-alert cm-alert--error" role="alert">{error}</p>}
  </section>
}
