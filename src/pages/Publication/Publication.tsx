import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Icon from '../../components/Icon'
import Header from '../../components/Header/Header'
import ContentStudio from '../../components/ContentStudio/ContentStudio'
import DailyProposals from '../../components/DailyProposals/DailyProposals'
import EditorialAgenda from '../../components/EditorialAgenda/EditorialAgenda'
import Sidebar from '../../components/Sidebar/Sidebar'
import { useAccount } from '../../context/AccountContext'
import Explorer from './Explorer'
import './Publication.css'

const tabs = [
  ['#rendimiento', 'trend', 'Rendimiento por formato', 'Compara y descubre patrones'],
  ['#explorar', 'search', 'Explora tus publicaciones', 'Busca y filtra tu biblioteca'],
  ['#estudio', 'edit', 'Estudio de contenido', 'Crea, revisa y programa'],
] as const

function PublicationPage() {
  const { selectedAccount } = useAccount()
  const location = useLocation()
  const navigate = useNavigate()
  const hashTab = tabs.findIndex(([hash]) => hash === location.hash)
  const active = hashTab >= 0 ? hashTab : new URLSearchParams(location.search).has('publicacion') ? 2 : 0
  const [openedAI, setOpenedAI] = useState(false)
  const [visited, setVisited] = useState<number[]>([])
  if (!visited.includes(active)) setVisited([...visited, active])

  function switchTab(index: number) {
    if (index !== active) navigate({search:location.search, hash:tabs[index][0]}, {preventScrollReset:true})
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="dashboard-shell">
        <Header title="Publicaciones" />
        <main className="dashboard-content publication-page">
          <div className="summary-intro pub-intro">
            <h1>De la idea <em>a la publicación.</em></h1>
            <svg viewBox="0 0 180 70" fill="none" aria-hidden="true">
              <path d="M5 45Q44 65 72 29T158 36" stroke="#88acd9" strokeDasharray="3 5"/>
              <g className="paper" transform="rotate(-12 77 35)">
                <rect x="41" y="10" width="48" height="51" rx="8" fill="#abcfff"/>
                <rect x="49" y="7" width="48" height="51" rx="8" fill="white" stroke="#2464cf"/>
                <path d="M55 35l12-15 9 10 5-6 10 11Z" fill="#3981ed"/>
                <circle cx="81" cy="17" r="4" fill="#e83984"/>
                <path d="M56 42h32M56 48h18" stroke="#a1bdeb" strokeWidth="3" strokeLinecap="round"/>
              </g>
              <g className="stamp"><circle cx="124" cy="35" r="15" fill="#07825c"/><path d="m117 35 5 5 9-10" stroke="white" strokeWidth="3" strokeLinecap="round"/></g>
            </svg>
          </div>
          <div role="tablist" aria-label="Publicaciones" className="aud-tabs pub-tabs">
            {tabs.map(([,icon,title,description], index) => {
              const selected = active === index
              return <button role="tab" id={'pub-tab-' + index} key={title} aria-controls={'pub-panel-' + index}
                aria-selected={selected} tabIndex={selected ? 0 : -1}
                onClick={() => switchTab(index)}
                onKeyDown={event => {
                  if (!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return
                  event.preventDefault()
                  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length
                  const button = document.getElementById('pub-tab-' + next)
                  button?.focus()
                  button?.click()
                }}>
                <Icon name={icon} size={24}/><strong>{title}</strong>
                <small>{description}</small>
              </button>
            })}
          </div>
          {visited.some(index => index < 2)
            ? <Explorer active={active} visited={visited}/>
            : tabs.slice(0,2).map(([hash], i) => <div key={hash} role="tabpanel" hidden id={'pub-panel-' + i} aria-labelledby={'pub-tab-' + i}/>)}
          <div role="tabpanel" id="pub-panel-2" aria-labelledby="pub-tab-2" hidden={active !== 2}>
            {visited.includes(2) && <>
              <ContentStudio account={selectedAccount} />
              <EditorialAgenda account={selectedAccount} mode="today" />
              <details className="studio-ai" onToggle={event => { if (event.currentTarget.open) setOpenedAI(true) }}>
                <summary><Icon name="sparkle"/> Estudio IA · Propuestas para revisar <Icon name="down"/></summary>
                {openedAI && <DailyProposals account={selectedAccount} />}
              </details>
            </>}
          </div>
        </main>
      </div>
    </div>
  )
}

export default PublicationPage
