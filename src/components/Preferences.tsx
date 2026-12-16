import { DisplayContext } from '../context/DisplayContext'
import { useLayoutEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Modal from './Modal'
import Icon from './Icon'

const options = [
  ['compact', 'Menú compacto', 'Muestra solo los iconos en ordenador para ampliar el área de trabajo.'],
  ['motion', 'Reducir movimiento', 'Minimiza las animaciones y transiciones.'],
  ['focus', 'Resaltar el foco', 'Usa un contorno más visible al navegar con el teclado.'],
] as const

const key = 'radar:preferences'
function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(saved)) return options.map(([name]) => name).filter(name => saved.includes(name))
  } catch { /* El navegador puede bloquear el almacenamiento. */ }
  return []
}

export function Preferences({ children }: { children: ReactNode }) {
  const [values, setValues] = useState<string[]>(readPreferences)
  const [open, setOpen] = useState(false)
  const [temporary, setTemporary] = useState(false)

  useLayoutEffect(() => {
    document.documentElement.dataset.preferences = values.join(' ')
  }, [values])

  function toggle(name: string) {
    apply(values.includes(name) ? values.filter(value => value !== name) : [...values, name])
  }

  function apply(next: string[]) {
    setValues(next)
    try { localStorage.setItem(key, JSON.stringify(next)); setTemporary(false) }
    catch { setTemporary(true) }
  }

  return <DisplayContext.Provider value={{
    compact: values.includes('compact'),
    toggleCompact: () => toggle('compact'),
    openSettings: () => setOpen(true),
  }}>
    {children}
    {open && createPortal(<div className="profile-edit-modal">
    <Modal className="reading-options" title="preferences-title" onDismiss={() => setOpen(false)}>
      <button aria-label="Cerrar ajustes" onClick={() => setOpen(false)}><Icon name="close"/></button>
      <h2 id="preferences-title">Ajustes de visualización</h2>
      <p role="status">{temporary ? 'Solo se aplicarán hasta que recargues la página.' : 'Se guardan automáticamente en este navegador.'}</p>
      {options.map(([name, label, description]) => <label key={name}>
        <span><strong>{label}</strong>{description}</span>
        <input type="checkbox" role="switch" aria-label={label} checked={values.includes(name)}
          onChange={() => toggle(name)}/>
      </label>)}
      <footer>
        <button disabled={!values.length} onClick={() => apply([])}>Restablecer</button>
        <button onClick={() => setOpen(false)}>Listo</button>
      </footer>
    </Modal>
  </div>, document.body)}
  </DisplayContext.Provider>
}
