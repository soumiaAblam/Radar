import { useDetailsDismiss } from './lib/useDismiss'
import { AccountProvider, useAccount } from './context/AccountContext'
import LoginPage from './pages/Login/Login'
import { useLayoutEffect, useRef } from 'react'
import { Preferences } from './components/Preferences'
import { Routes, Route, Link, useLocation, useNavigationType } from 'react-router-dom'
import DashboardPage from './pages/Dashboard/Dashboard'
import AudiencePage from './pages/Audience/Audience'
import PublicationPage from './pages/Publication/Publication'
import RadarPage from './pages/Radar/Radar'
import ContentManagementPage from './pages/ContentManagement/ContentManagement'
import './app-polish.css'
import './navigation.css'

const titles: Record<string, string> = {
  '/': 'Acceso', '/dashboard': 'Resumen', '/audiencia': 'Audiencia',
  '/publicaciones': 'Publicaciones', '/gestion-de-contenidos': 'Gestión de contenidos', '/radar': 'Radar',
}

function AccountRoutes() {
  const { selectedAccount, ready, accountError, refreshAccounts } = useAccount()
  const { pathname } = useLocation()
  useDetailsDismiss(pathname)
  const navigation = useNavigationType()
  const previous = useRef(pathname)
  useLayoutEffect(() => {
    const path = pathname.toLowerCase().replace(/\/+$/, '') || '/'
    document.title = (titles[path] ?? 'Página no encontrada') + ' | Retorika Radar'
    if (previous.current !== pathname && navigation !== 'POP') window.scrollTo(0, 0)
    previous.current = pathname
  }, [pathname, navigation])
  if (!ready && pathname !== '/') return <main className="route-state" role="status">
    {accountError ? <>{accountError} <button onClick={refreshAccounts}>Reintentar</button></> : 'Cargando cuentas…'}
  </main>
  return <Routes key={selectedAccount.id}>
    <Route path="/" element={<LoginPage />} />
    <Route path="/Dashboard" element={<DashboardPage />} />
    <Route path="/audiencia" element={<AudiencePage />} />
    <Route path="/publicaciones" element={<PublicationPage />} />
    <Route path="/gestion-de-contenidos" element={<ContentManagementPage />} />
    <Route path="/radar" element={<RadarPage />} />
    <Route path="*" element={<main className="route-state">
      <strong>RETORIKA RADAR · 404</strong>
      <h1>No encontramos esta página</h1>
      <Link to="/Dashboard">Ir al resumen</Link>
    </main>} />
  </Routes>
}

export default function App() {
  return <AccountProvider><Preferences><AccountRoutes /></Preferences></AccountProvider>
}
