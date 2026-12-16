import { useState } from 'react'
import type { FormEvent } from 'react'
import './Login.css'
import Icon from '../../components/Icon'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

const invalid = 'El correo o la contraseña no son correctos.'
const demoEmail = 'demo@demo.com'

function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [caps, setCaps] = useState(false)
  const [missing, setMissing] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const field = !email.trim() || !event.currentTarget.querySelector<HTMLInputElement>('#email')?.validity.valid
      ? 'email' : !password ? 'password' : ''
    if (field) {
      setMissing(field)
      document.getElementById(field)?.focus()
      return setMessage(invalid)
    }
    if (email.trim().toLowerCase() !== demoEmail) return setMessage(invalid)
    setBusy(true)
    setMessage('')
    try {
      const { error, data } = await supabase.auth.signInWithPassword({ email: demoEmail, password })
      if (error?.status === 429) return setMessage('Demasiados intentos. Espera un momento antes de volver a intentarlo.')
      if (error && (error.status === 0 || !error.status || error.status >= 500)) throw error
      if (error || !data.session) return setMessage(invalid)
      navigate('/Dashboard')
    } catch {
      setMessage('No se pudo conectar con el servicio de acceso. Vuelve a intentarlo.')
    } finally { setBusy(false) }
  }

  return (
    <main className="login-page">
      <section className="brand-panel" aria-labelledby="brand-title">
        <div className="brand-panel__content">
          <a className="brand" href="#access-form" aria-label="Retorika Radar, ir al acceso">
            <span>RETORIKA RADAR</span>
          </a>
          <div className="brand-panel__copy">
            <h1 id="brand-title">Tus redes, con una mirada más clara.</h1>
            <p>Convierte datos de Instagram en decisiones de contenido que impulsan tu comunidad.</p>
          </div>
          <div className="welcome-visual growth-art" aria-hidden="true">
            <svg viewBox="0 0 480 185" fill="none">
              <path className="growth-line" pathLength="1" d="M5 151C80 149 80 66 140 86S224 159 288 94 369 104 464 18" stroke="#76efcd" strokeWidth="4" strokeLinecap="round" />
              <path className="growth-tip" d="M441 15l26 0-1 26" stroke="#76efcd" strokeWidth="4" strokeLinecap="round" />
            </svg>
            <span><Icon name="post" size={32}/>Publicaciones</span>
            <span><Icon name="heart" size={32}/>Interacciones</span>
            <span><Icon name="users" size={32}/>Comunidad</span>
          </div>
        </div>
        <p className="brand-panel__footer">© 2026 Retorika Academy</p>
      </section>

      <section className="access-panel" aria-labelledby="access-title">
        <div className="access-panel__content">
          <div className="mobile-brand" aria-label="Retorika Radar">RETORIKA RADAR</div>
          <header>
            <h2 id="access-title">Bienvenida de nuevo</h2>
            <p className="access-panel__intro">Accede a tu espacio de análisis y crecimiento.</p>
          </header>

          {/* El envío del formulario ejecuta handleSubmit y valida el acceso. */}

          <form id="access-form" className="access-form" onSubmit={handleSubmit} noValidate aria-busy={busy}
            onChange={() => { setMessage(''); setMissing('') }}>
            <label htmlFor="email">Correo profesional</label>
            <input id="email" type="email" inputMode="email" required autoCapitalize="none" spellCheck={false}
              readOnly={busy} aria-invalid={missing === 'email'} aria-describedby={message ? 'access-error' : undefined} autoComplete="email" placeholder="tu@empresa.com" value={email} onChange={(event) => setEmail(event.target.value)} />
            <div className="label-row">
              <label htmlFor="password">Contraseña</label>
            </div>
            <div className="password-field">
              <input id="password" required readOnly={busy} aria-invalid={missing === 'password'} aria-describedby={message ? 'access-error' : undefined}
                onKeyDown={event => setCaps(event.getModifierState('CapsLock'))}
                onKeyUp={event => setCaps(event.getModifierState('CapsLock'))}
                onBlur={() => setCaps(false)} type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Introduce tu contraseña" value={password} onChange={(event) => setPassword(event.target.value)} />
              <button type="button" className="password-toggle" onClick={() => setShowPassword((currentValue) => !currentValue)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{showPassword ? 'Ocultar' : 'Mostrar'}</button>
            </div>
            {caps && <span className="caps-notice" role="status"><Icon name="alert" size={16}/>Bloq Mayús activado</span>}
            <button className="primary-button" type="submit" disabled={busy}>{busy && <span className="aud-spinner" aria-hidden="true"/>}{busy ? 'Entrando…' : 'Entrar en Radar'}</button>
            {message && <p id="access-error" className="form-message" role="alert">{message}</p>}
          </form>
        </div>
      </section>
    </main>
    
  )
}

export default LoginPage
