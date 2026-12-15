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

function PublicationPage() {
  const { selectedAccount } = useAccount()
  const location = useLocation()
  const navigate = useNavigate()
  const exploring = location.hash === '#explorar' && !new URLSearchParams(location.search).has('publicacion')
  const [openedAI, setOpenedAI] = useState(false)
  const [visited, setVisited] = useState(exploring)

  function switchTab(index: number) {
    if (index) setVisited(true)
    navigate(index ? '#explorar' : '#estudio', {preventScrollReset:true})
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
            {['Estudio de contenido', 'Explora tus publicaciones'].map((title, index) => {
              const selected = exploring === Boolean(index)
              return <button role="tab" id={'pub-tab-' + index} key={title} aria-controls={'pub-panel-' + index}
                aria-selected={selected} tabIndex={selected ? 0 : -1}
                onClick={() => switchTab(index)}
                onKeyDown={event => {
                  if (!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return
                  event.preventDefault()
                  const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index
                  const button = document.getElementById('pub-tab-' + next)
                  button?.focus()
                  button?.click()
                }}>
                <Icon name={index ? 'search' : 'edit'} size={24}/><strong>{title}</strong>
                <small>{index ? 'Filtra, compara y analiza' : 'Crea, revisa y programa'}</small>
              </button>
            })}
          </div>
          <div role="tabpanel" id="pub-panel-0" aria-labelledby="pub-tab-0" hidden={exploring}>
            <ContentStudio account={selectedAccount} />
            <EditorialAgenda account={selectedAccount} mode="today" />
            <details className="studio-ai" onToggle={event => { if (event.currentTarget.open) setOpenedAI(true) }}>
              <summary><Icon name="sparkle"/> Estudio IA · Propuestas para revisar <Icon name="down"/></summary>
              {openedAI && <DailyProposals account={selectedAccount} />}
            </details>
          </div>
          <div role="tabpanel" id="pub-panel-1" aria-labelledby="pub-tab-1" hidden={!exploring}>
            {(visited || exploring) && <Explorer />}
          </div>
        </main>
      </div>
    </div>
  )
}

export default PublicationPage
