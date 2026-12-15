import { useDetailsDismiss } from './lib/useDismiss'
import { AccountProvider, useAccount } from './context/AccountContext'
import LoginPage from './pages/Login/Login'
import { Routes, Route, useLocation } from 'react-router-dom'
import DashboardPage from './pages/Dashboard/Dashboard'
import AudiencePage from './pages/Audience/Audience'
import PublicationPage from './pages/Publication/Publication'
import RadarPage from './pages/Radar/Radar'
import ContentManagementPage from './pages/ContentManagement/ContentManagement'
import './app-polish.css'

function AccountRoutes() {
  const { selectedAccount, ready, accountError, refreshAccounts } = useAccount()
  const { pathname } = useLocation()
  useDetailsDismiss(pathname)
  if (!ready && pathname !== '/') return <main className="dashboard-content" role="status">
    {accountError ? <>{accountError} <button onClick={refreshAccounts}>Reintentar</button></> : 'Cargando cuentas…'}
  </main>
  return <Routes key={selectedAccount.id}>
    <Route path="/" element={<LoginPage />} />
    <Route path="/Dashboard" element={<DashboardPage />} />
    <Route path="/audiencia" element={<AudiencePage />} />
    <Route path="/publicaciones" element={<PublicationPage />} />
    <Route path="/gestion-de-contenidos" element={<ContentManagementPage />} />
    <Route path="/radar" element={<RadarPage />} />
  </Routes>
}

export default function App() {
  return <AccountProvider><AccountRoutes /></AccountProvider>
}
