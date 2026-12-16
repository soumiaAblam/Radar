import Icon from '../Icon'
import './sidebar.css'
import { Link, NavLink } from 'react-router-dom'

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
  return (
    <aside className="sidebar" aria-label="Navegación principal">
      <button className="skip-main" onClick={() => {
        const main = document.querySelector('main')
        if (main) {
          main.tabIndex = -1
          main.focus({ preventScroll: true })
          window.scrollTo(0, 0)
        }
      }}>Saltar al contenido</button>
      <Link className="sidebar-brand" to="/Dashboard" aria-label="Retorika Radar, ir al inicio">
        <strong>RETORIKA</strong>
        <span>RADAR</span>
      </Link>

      <nav>
        <ul className="sidebar-menu">
          {navigationItems.map((item) => (
            <li key={item.label}>
              <NavLink onClick={event => {
                if (event.currentTarget.matches('[aria-current="page"]') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                  window.scrollTo(0, 0)
                }
              }} className={({ isActive }) => isActive ? 'sidebar-link sidebar-link--active' : 'sidebar-link'} to={item.href} aria-label={item.label} title={item.label}>
                <NavigationIcon name={item.icon} />
                <span className="nav-full">{item.label}</span>
                <span className="nav-short" aria-hidden="true">{item.icon === 'content' ? 'Contenidos' : item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-settings-wrap">
        <button type="button" className="sidebar-settings" aria-label="Ajustes" title="Ajustes" aria-haspopup="dialog" onClick={() => window.dispatchEvent(new Event('radar:preferences'))}>
          <Icon name="settings" /><span>Ajustes</span>
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
