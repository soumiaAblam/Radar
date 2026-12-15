import Icon from '../Icon'
import Modal from '../Modal'
import { useDismiss } from '../../lib/useDismiss'
import type { RadarAccount } from '../../context/AccountContext'
import { useEffect, useState, type FormEvent } from 'react'
import './header.css'
import { ensureDemoSession, supabase } from '../../lib/supabase'
import { useAccount } from '../../context/AccountContext'

interface HeaderProps { title: string; showPeriod?: boolean }

type OpenPanel = 'accounts' | 'add-account' | 'notifications' | 'profile' | 'edit-profile' | null

type ProfileDetails = {
  name: string
  email: string
}

async function readableFunctionError(error: unknown, fallback: string) {
  const context = (error as { context?: Response })?.context
  if (context) {
    try {
      const payload = await context.clone().json() as { error?: string }
      if (payload.error) return payload.error
    } catch {
      // Conservamos el mensaje seguro por defecto si la respuesta no es JSON.
    }
  }
  if (error instanceof Error && error.message && !error.message.includes('Failed to send a request to the Edge Function')) return error.message
  return fallback
}

function Header({ title }: HeaderProps) {
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null)
  const closePanel = () => setOpenPanel(null)
  const profileRef = useDismiss<HTMLDivElement>(openPanel === 'profile', closePanel)
  const bellRef = useDismiss<HTMLDivElement>(openPanel === 'notifications', closePanel)
  const switchRef = useDismiss<HTMLDivElement>(openPanel === 'accounts', closePanel)
  const manageRef = useDismiss<HTMLDivElement>(openPanel === 'add-account', closePanel)
  const [confirmation, setConfirmation] = useState<{ account: RadarAccount; action: 'unlink' | 'delete' } | null>(null)
  const [managing, setManaging] = useState(false)
  const [chooseLevel, setChooseLevel] = useState(false)
  const { accounts, selectedAccount, selectAccount, refreshAccounts, accountError, synchronize, syncState } = useAccount()
  const [connectionMessage, setConnectionMessage] = useState(() => {
    const status = new URLSearchParams(location.search).get('instagram')
    if (status === 'connected') return 'Cuenta vinculada correctamente.'
    if (status === 'error') return 'No se completó la autorización. Puedes volver a intentarlo.'
    return ''
  })
  const [connectingLevel, setConnectingLevel] = useState<'basic' | 'advanced' | null>(null)
  const isProtectedDemo = accounts.some(account => account.isPrimary)
  const [isAuthorizingPrimary, setIsAuthorizingPrimary] = useState(false)
  const [profile, setProfile] = useState<ProfileDetails>({ name: 'Usuario demo', email: 'demo@demo.com' })
  const [profileDraft, setProfileDraft] = useState<ProfileDetails>(profile)
  const [newPassword, setNewPassword] = useState('')
  const [profileMessage, setProfileMessage] = useState('')

  useEffect(() => {
    const parameters = new URLSearchParams(window.location.search)
    if (parameters.has('instagram')) {
      parameters.delete('instagram')
      parameters.delete('reason')
      const search = parameters.toString()
      window.history.replaceState(window.history.state, '', window.location.pathname + (search ? '?' + search : ''))
    }
  }, [])

  const togglePanel = (panel: Exclude<OpenPanel, null>) => {
    setChooseLevel(false)
    setOpenPanel((currentPanel) => currentPanel === panel ? null : panel)
  }

  const openProfileEditor = () => {
    setProfileDraft(profile)
    setNewPassword('')
    setProfileMessage('')
    setOpenPanel('edit-profile')
  }

  const saveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setProfile({
      name: profileDraft.name.trim() || profile.name,
      email: profileDraft.email.trim() || profile.email,
    })
    setNewPassword('')
    setProfileMessage('Perfil actualizado en esta sesión de demostración.')
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    window.location.assign('/')
  }

  const requestAccountLink = async (level: 'basic' | 'advanced', accountId?: string) => {
    setConnectionMessage('')
    setConnectingLevel(level)

    try {
      await ensureDemoSession()
      const functionName = level === 'basic' ? 'instagram-direct-oauth-start' : 'instagram-oauth-start'
      const { data, error } = await supabase.functions.invoke(functionName, {
        body: { accountId, connectionIntent: isProtectedDemo ? 'additional_advanced' : 'standard' },
      })

      if (error || !data?.authorizationUrl) {
        throw error ?? new Error('No se ha recibido la URL de autorización de Instagram.')
      }

      window.location.assign(data.authorizationUrl as string)
    } catch (error) {
      const fallback = level === 'basic'
        ? 'La conexión básica de Instagram aún no está activada. Configura Instagram Login y vuelve a intentarlo.'
        : 'No se ha podido iniciar la conexión avanzada con Meta. Vuelve a intentarlo.'
      setConnectionMessage(await readableFunctionError(error, fallback))
      setConnectingLevel(null)
    }
  }

  const authorizePrimaryAccount = async () => {
    setConnectionMessage('')
    setIsAuthorizingPrimary(true)
    try {
      await ensureDemoSession()
      const { data, error } = await supabase.functions.invoke('demo-instagram-link-create')
      if (error || !data?.authorizationUrl) throw error ?? new Error('No se ha recibido el enlace de autorización.')
      window.location.assign(data.authorizationUrl as string)
    } catch (error) {
      setConnectionMessage(await readableFunctionError(error, 'No se ha podido iniciar la autorización de @Retorika_Academy. Inténtalo de nuevo.'))
    } finally {
      setIsAuthorizingPrimary(false)
    }
  }

  const changeLink = async (account: RadarAccount, action: 'unlink' | 'delete') => {
    if (account.isPrimary || account.source !== 'instagram' || managing) return
    setManaging(true)
    setConnectionMessage('')
    try {
      const { data, error } = await supabase.functions.invoke('instagram-manage', { body: { target: account.id, operation: action } })
      if (error || data?.id !== account.id) throw error
      await refreshAccounts()
      closePanel()
    } catch { setConnectionMessage('No se pudo modificar la cuenta. Comprueba los permisos y vuelve a intentarlo.') }
    finally { setManaging(false); setConfirmation(null) }
  }
  const locked = managing || !!connectingLevel || isAuthorizingPrimary
  const syncing = syncState === 'busy'
  const syncText = syncing ? 'Sincronizando…' : syncState === 'failed' ? 'Falló la sincronización · Reintentar' : 'Sincronizar métricas y publicaciones'
  const closeProfile = () => {
    if ((!newPassword && profile.name === profileDraft.name && profile.email === profileDraft.email) ||
        window.confirm('¿Descartar los cambios de perfil sin guardar?')) closePanel()
  }
  return <>
    <header className="app-header">
      <p className="app-header__context">{title}</p>
      <div className="active-account">
        <span>Cuenta activa</span>
        <strong aria-live="polite"><Icon name="instagram" size={20} />@{selectedAccount.handle}</strong>
        {selectedAccount.connectionStatus === 'connected' ?
          <button type="button" title="Sincronizar métricas y publicaciones" className={`sync-link sync-link--${syncState ?? 'idle'}`} onClick={synchronize} disabled={syncing}>
            <Icon size={15} name={syncState === 'done' ? 'check' : syncState === 'failed' ? 'alert' : 'sync'}/>
            <span aria-live="polite">{syncState === 'done' ? 'Sincronizado · Volver a sincronizar' : syncText}</span>
          </button> : selectedAccount.source === 'instagram' && <span>Requiere autorización</span>}
      </div>
      <div className="header-account-actions">
        <div className="header-popover" ref={switchRef}>
          <button type="button" className="account-control" aria-expanded={openPanel === 'accounts'} onClick={() => togglePanel('accounts')}>
            <Icon name="switch"/>Cambiar cuenta<Icon name="down" size={15}/>
          </button>
          {openPanel === 'accounts' && <section className="header-panel switch-panel" aria-label="Cuentas vinculadas">
            {accounts.map(account => <button key={account.id} type="button" aria-pressed={account.id === selectedAccount.id}
              onClick={() => { selectAccount(account.id); closePanel() }}>
              <Icon name="instagram"/>@{account.handle}{account.id === selectedAccount.id && <Icon name="check"/>}
            </button>)}
          </section>}
        </div>
        <div className="header-popover" ref={manageRef}>
          <button className="account-control" type="button" aria-expanded={openPanel === 'add-account'} onClick={() => togglePanel('add-account')}>
            <Icon name="settings"/>Gestionar cuentas
          </button>
          {openPanel === 'add-account' && <section className="header-panel manage-panel" aria-label="Gestionar cuentas">
            {accounts.filter(a => a.source === 'instagram').map(a => <article key={a.id}>
              <strong><Icon name="instagram" size={21}/>@{a.handle}{a.isPrimary && <small>Cuenta principal</small>}</strong>
              <div>
                <button disabled={locked} onClick={() => a.isPrimary ? authorizePrimaryAccount() : requestAccountLink(a.level === 'basic' ? 'basic' : 'advanced', a.id)}><Icon name="shield"/>Autorizar</button>
                <button disabled={locked || a.isPrimary || a.connectionStatus === 'pending'} onClick={() => setConfirmation({ account: a, action: 'unlink' })}><Icon name="unlink"/>Desvincular</button>
                <button disabled={locked || a.isPrimary} onClick={() => setConfirmation({ account: a, action: 'delete' })}><Icon name="trash"/> Eliminar</button>
              </div>
            </article>)}
            <button type="button" className="link-add" disabled={locked} onClick={() => isProtectedDemo ? requestAccountLink('advanced') : setChooseLevel(!chooseLevel)}><Icon name="plus"/>Añadir cuenta</button>
            {chooseLevel && <div><button disabled={locked} onClick={() => requestAccountLink('basic')}>Instagram básico</button>
              <button disabled={locked} onClick={() => requestAccountLink('advanced')}>Meta avanzado</button></div>}
          </section>}
        </div>
      </div>
      <div className="app-header__actions">
        <div className="header-popover" ref={bellRef}>
          <button type="button" className="icon-button" aria-label="Notificaciones" aria-expanded={openPanel === 'notifications'} onClick={() => togglePanel('notifications')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
          </button>
          {openPanel === 'notifications' && (
            <section className="header-panel notification-panel" aria-label="Notificaciones">
              <div className="header-panel__title">
                <h2>Notificaciones</h2>
                <button type="button" aria-label="Cerrar notificaciones" onClick={closePanel}><Icon name="close"/></button>
              </div>
              <p>No tienes nuevas notificaciones.</p>
            </section>
          )}
        </div>
        <div className="header-popover" ref={profileRef}>
          <button type="button" className="profile-avatar" aria-label="Abrir perfil" aria-expanded={openPanel === 'profile'} onClick={() => togglePanel('profile')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.25" /><path d="M5.5 20c.85-3.25 3.05-5 6.5-5s5.65 1.75 6.5 5" /></svg>
          </button>
          {openPanel === 'profile' && (
            <section className="header-panel profile-panel" aria-label="Perfil de usuario">
              <button type="button" className="header-panel__close" aria-label="Cerrar perfil" onClick={closePanel}><Icon name="close"/></button>
              <div className="profile-panel__photo" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.25" /><path d="M5.5 20c.85-3.25 3.05-5 6.5-5s5.65 1.75 6.5 5" /></svg></div>
              <strong>{profile.name}</strong>
              <span>{profile.email}</span>
              <div className="profile-panel__actions">
                <button type="button" onClick={openProfileEditor}>Editar cuenta</button>
                <button type="button" className="profile-panel__logout" onClick={signOut}>Cerrar sesión</button>
              </div>
            </section>
          )}
        </div>
      </div>
    </header>
    {(connectionMessage || accountError) && <div className="account-notice" role="status">{accountError || connectionMessage}
      {accountError ? <button onClick={refreshAccounts}>Reintentar</button> : <button aria-label="Cerrar aviso" onClick={() => setConnectionMessage('')}><Icon name="close"/></button>}
    </div>}
    {confirmation && (
      <div className="profile-edit-modal">
        <Modal title="confirm-account-title" className="profile-edit-modal__card account-confirm"
          onDismiss={() => { if (!managing) setConfirmation(null) }}>
          <h2 id="confirm-account-title">
            ¿{confirmation.action === 'delete' ? 'Eliminar' : 'Desvincular'} @{confirmation.account.handle}?
          </h2>
          <span>{confirmation.action === 'delete'
            ? 'Se borrarán definitivamente la cuenta y sus datos en Radar. Tu perfil de Instagram se conservará.'
            : 'Radar dejará de tener acceso a esta cuenta. Conservarás su historial y podrás volver a autorizarla.'}</span>
          <div className="profile-edit-modal__actions">
            <button type="button" disabled={managing} onClick={() => setConfirmation(null)}>Cancelar</button>
            <button type="button" disabled={managing} onClick={() => changeLink(confirmation.account, confirmation.action)}>
              {managing ? 'Procesando…' : confirmation.action === 'delete' ? 'Eliminar cuenta' : 'Desvincular cuenta'}
            </button>
          </div>
        </Modal>
      </div>
    )}
    {openPanel === 'edit-profile' && (
      <div className="profile-edit-modal">
        <Modal title="profile-edit-title" className="profile-edit-modal__card" onDismiss={closeProfile}>
          <button type="button" className="profile-edit-modal__close" aria-label="Cerrar edición de perfil" onClick={closeProfile}><Icon name="close"/></button>
          <p>PERFIL</p>
          <h2 id="profile-edit-title">Editar perfil</h2>
          <span>Actualiza los datos visibles de tu cuenta.</span>
          <form onSubmit={saveProfile}>
            <label>Nombre<input type="text" value={profileDraft.name} onChange={(event) => setProfileDraft((current) => ({ ...current, name: event.target.value }))} autoComplete="name" required /></label>
            <label>Email<input type="email" value={profileDraft.email} onChange={(event) => setProfileDraft((current) => ({ ...current, email: event.target.value }))} autoComplete="email" required /></label>
            <label>Nueva contraseña<input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Dejar en blanco para no cambiarla" autoComplete="new-password" minLength={6} /></label>
            <div className="profile-edit-modal__actions"><button type="button" onClick={closeProfile}>Cancelar</button><button type="submit">Guardar cambios</button></div>
          </form>
          {profileMessage && <strong className="profile-edit-modal__message" role="status">{profileMessage}</strong>}
        </Modal>
      </div>
    )}
    </>
}

export default Header
