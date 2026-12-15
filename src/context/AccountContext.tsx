import { createContext, useContext, useEffect, useCallback, useRef, useState, type ReactNode } from 'react'
import { ensureDemoSession, supabase } from '../lib/supabase'

export type RadarAccount = {
  id: string
  handle: string
  source: 'demo' | 'instagram'
  level: 'demo' | 'basic' | 'advanced'
  isPrimary?: boolean
  connectionStatus?: 'pending' | 'connected' | 'expired' | 'error'
}

type Sync = 'busy' | 'done' | 'failed'
type AccountContextValue = {
  accounts: RadarAccount[]
  selectedAccount: RadarAccount
  selectAccount: (accountId: string) => void
  ready: boolean
  accountError: string
  syncState?: Sync
  synchronize: () => Promise<void>
  refreshAccounts: () => Promise<void>
}

const demoAccounts: RadarAccount[] = [
  { id: 'retorika-academy', handle: 'Retorika_academy', source: 'demo', level: 'demo' },
  { id: 'retorika-media', handle: 'Retorika_home', source: 'demo', level: 'demo' },
  { id: 'retorika-lab', handle: 'Retorika_business', source: 'demo', level: 'demo' },
]

const selectedAccountStorageKey = 'retorika-radar-selected-account'
const AccountContext = createContext<AccountContextValue | null>(null)

function getStoredAccountId() {
  try {
    return window.localStorage.getItem(selectedAccountStorageKey) ?? demoAccounts[0].id
  } catch {
    return demoAccounts[0].id
  }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<RadarAccount[]>(demoAccounts)
  const [selectedAccountId, setSelectedAccountId] = useState(getStoredAccountId)

  const [accountError, setAccountError] = useState('')
  const [ready, setReady] = useState(false)
  const sessionUser = useRef<string | null>(null)
  const revision = useRef(0)
  const refreshAccounts = useCallback(async () => {
    const current = ++revision.current
    try {
      await ensureDemoSession()
      const { data: userData, error: userError } = await supabase.auth.getUser()
      if (userError || !userData.user || userData.user.is_anonymous) throw userError ?? new Error('Sesión no disponible.')
      const isProtectedDemo = userData.user.email?.toLowerCase() === 'demo@demo.com'
      const accountsResult = await supabase
        .from('instagram_accounts')
        .select('id, username, auth_provider, connection_status')
        .eq('user_id', userData.user.id)
        .order('created_at', { ascending: true })
      let data: Array<{ id: string, username: string, auth_provider?: string, connection_status?: 'pending' | 'connected' | 'expired' | 'error' }> | null = accountsResult.data
      let error = accountsResult.error

      // Mantiene la aplicación operativa mientras se aplica la migración que
      // incorpora auth_provider en instalaciones ya existentes.
      if (error?.code === '42703') {
        const legacyQuery = await supabase
          .from('instagram_accounts')
          .select('id, username, connection_status')
          .eq('user_id', userData.user.id)
          .order('created_at', { ascending: true })
        data = legacyQuery.data
        error = legacyQuery.error
      }

      if (error) throw error

      const instagramAccounts: RadarAccount[] = (data ?? []).map((account) => ({
        id: account.id,
        handle: account.username,
        source: 'instagram',
        level: account.auth_provider === 'instagram' ? 'basic' : 'advanced',
        isPrimary: isProtectedDemo && account.username.toLowerCase() === 'retorika_academy',
        connectionStatus: account.connection_status,
      }))

      const nextAccounts = isProtectedDemo ? instagramAccounts : [...instagramAccounts, ...demoAccounts]
      if (current !== revision.current) return
      setAccountError('')
      setReady(true)
      sessionUser.current = userData.user.id
      const available = nextAccounts.length ? nextAccounts : demoAccounts
      setAccounts(available)
      setSelectedAccountId(id => available.find(a => a.id === id)?.id ?? available.find(a => a.isPrimary)?.id ?? available[0].id)
    } catch {
      if (current !== revision.current) return
      const { data } = await supabase.auth.getSession()
      if (current !== revision.current) return
      if (data.session) setAccountError('No se pudieron actualizar las cuentas.')
      else { setAccounts(demoAccounts); setAccountError(''); setReady(true) }
    }
  }, [])

  useEffect(() => {
    let timer: number | undefined
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      clearTimeout(timer)
      if (!session) {
        revision.current++
        sessionUser.current = null
        setAccounts(demoAccounts)
        setAccountError('')
        setReady(true)
      } else {
        if (sessionUser.current !== session.user.id) setReady(false)
        timer = window.setTimeout(() => void refreshAccounts(), 0)
      }
    })
    return () => { clearTimeout(timer); listener.subscription.unsubscribe() }
  }, [refreshAccounts])

  useEffect(() => {
    if (!ready || !accounts.some(account => account.id === selectedAccountId)) return
    try { window.localStorage.setItem(selectedAccountStorageKey, selectedAccountId) } catch { /* Sesión sin almacenamiento */ }
  }, [accounts, selectedAccountId, ready])

  const selectAccount = (accountId: string) => {
    if (!accounts.some((account) => account.id === accountId)) return
    setSelectedAccountId(accountId)
  }

  const selectedAccount = accounts.find((account) => account.id === selectedAccountId) ?? accounts[0]
  const pending = useRef(new Set<string>())
  const [results, setResults] = useState<Record<string, Sync>>({})
  const synchronize = async () => {
    const { id, connectionStatus } = selectedAccount
    if (pending.current.has(id) || connectionStatus !== 'connected') return
    pending.current.add(id)
    const update = (state: Sync) => setResults(previous => ({ ...previous, [id]: state }))
    update('busy')
    try {
      await ensureDemoSession()
      const { data, error } = await supabase.functions.invoke('instagram-sync', { body: { accountId: id } })
      if (error || !Number.isInteger(data?.imported) || data.imported < 0 || data.error) throw error
      window.dispatchEvent(new CustomEvent('radar:sync-complete', { detail: { accountId: id } }))
      update('done')
    } catch {
      update('failed')
      await refreshAccounts()
    } finally { pending.current.delete(id) }
  }
  const value = { accounts, selectedAccount, selectAccount, ready, refreshAccounts, accountError, syncState: results[selectedAccount.id], synchronize }

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

export function useAccount() {
  const context = useContext(AccountContext)
  if (!context) throw new Error('useAccount debe utilizarse dentro de AccountProvider.')
  return context
}
