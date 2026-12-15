import Icon from '../Icon'
import { useDismiss } from '../../lib/useDismiss'
import './sidebar.css'
import { NavLink } from 'react-router-dom'
import { useState } from 'react'

const navigationItems = [
  { icon: 'summary', label: 'Resumen', href: '/Dashboard' },
  { icon: 'audience', label: 'Audiencia', href: '/audiencia' },
  { icon: 'publication', label: 'Publicaciones', href: '/publicaciones' },
  { icon: 'content', label: 'Gestión de contenidos', href: '/gestion-de-contenidos' },
  { icon: 'radar', label: 'Radar', href: '/radar' },
]

type NavigationIconName = typeof navigationItems[number]['icon']

function NavigationIcon({ name }: { name: NavigationIconName }) {
  if (name === 'summary') return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
  if (name === 'audience') return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.2" /><path d="M3.5 20c.7-3.4 2.65-5.2 5.5-5.2s4.8 1.8 5.5 5.2M15.3 15.2c2.55.1 4.2 1.7 4.7 4.8" /></svg>
  if (name === 'publication') return <Icon name="post"/>
  if (name === 'content') return <Icon name="folder"/>
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>
}

function Sidebar() {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const settingsRef = useDismiss<HTMLDivElement>(isSettingsOpen, () => setIsSettingsOpen(false))

  return (
    <aside className="sidebar" aria-label="Navegación principal">
      <a className="sidebar-brand" href="/Dashboard" aria-label="Retorika Radar, ir al inicio">
        <strong>RETORIKA</strong>
        <span>RADAR</span>
      </a>

      <nav>
        <ul className="sidebar-menu">
          {navigationItems.map((item) => (
            <li key={item.label}>
              <NavLink className={({ isActive }) => isActive ? 'sidebar-link sidebar-link--active' : 'sidebar-link'} to={item.href} aria-label={item.label}>
                <NavigationIcon name={item.icon} />
                <span className="nav-full">{item.label}</span>
                <span className="nav-short" aria-hidden="true">{item.icon === 'content' ? 'Contenidos' : item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-settings-wrap" ref={settingsRef}>
        {isSettingsOpen && (
          <section className="settings-menu" aria-label="Menú de ajustes">
            <button type="button" className="settings-menu__close" aria-label="Cerrar ajustes" onClick={() => setIsSettingsOpen(false)}><Icon name="close"/></button>
            <div className="settings-menu__group settings-menu__group--first">
              <button type="button">Ajustes lingüísticos</button>
              <button type="button">Ajustes de apariencia</button>
              <button type="button">Ajustes de fuentes</button>
            </div>
            <div className="settings-menu__group">
              <button type="button">Ajustes de privacidad</button>
            </div>
            <div className="settings-menu__group settings-menu__group--danger">
              <button type="button">Desactivar cuenta</button>
              <button type="button">Eliminar cuenta</button>
            </div>
          </section>
        )}
        <button type="button" className="sidebar-settings" aria-expanded={isSettingsOpen} onClick={() => setIsSettingsOpen((isOpen) => !isOpen)}>
          <Icon name="settings" />
          Ajustes
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
