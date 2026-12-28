import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AccountInfo } from '../../shared/account.ts'
import { useStore } from './store.tsx'
import { accountInfo, readLink, syncNow, type SyncResult } from './sync.ts'

interface Account {
  /** null enquanto não se sabe, ou sem servidor. */
  info: AccountInfo | null
  /** Gasto do coach com IA. null quando ele não está disponível para esta pessoa. */
  ai: { spent: number; cap: number } | null
  sync: SyncResult['state'] | 'working' | null
  /** Hora da última sincronização completa. */
  last: number | null
  /** Músicas grandes demais para a conta. */
  tooBig: number
  refresh: () => Promise<AccountInfo | null>
  syncAccount: (join?: boolean) => Promise<SyncResult['state'] | null>
}

const AccountContext = createContext<Account | null>(null)
export function useAccount(): Account {
  const account = useContext(AccountContext)
  if (!account) throw new Error('useAccount fora do AccountProvider')
  return account
}

/** No meio de um exercício nada muda na tela: a sincronização espera. */
const practicing = () => document.querySelector('.play') !== null

export function AccountProvider({ children }: { children: ReactNode }) {
  const { attempts, practice, settings, songs, workouts, reload } = useStore()
  const [info, setInfo] = useState<AccountInfo | null>(null)
  const [local, setLocal] = useState<Account['ai']>(null)
  const [state, setState] = useState<Account['sync']>(null)
  const [last, setLast] = useState<number | null>(null)
  const [tooBig, setTooBig] = useState(0)
  const running = useRef<Promise<SyncResult['state']> | null>(null)
  const user = info?.ready ? info.person?.id : undefined

  const refresh = useCallback(async () => {
    const next = await accountInfo()
    if (next) setInfo(next)
    // No computador de quem desenvolve, a IA funciona só com a chave, sem conta nem publicação.
    if (import.meta.env.DEV && !(next?.ready && next.ai)) {
      const r = await fetch('/api/coach').catch(() => null)
      setLocal(r?.ok && r.headers.get('content-type')?.includes('json') ? (await r.json()) as Account['ai'] : null)
    }
    return next
  }, [])

  const syncAccount = useCallback(async (join = false) => {
    if (!user) return null
    // Uma de cada vez: a segunda espera e confere de novo.
    while (running.current) await running.current.catch(() => {})
    running.current = (async () => {
      setState('working')
      const r = await syncNow(user, join).catch((): SyncResult => ({ state: 'offline' }))
      setState(r.state)
      if (r.state === 'signed-out') await refresh()
      if (r.state !== 'done') return r.state
      setLast(Date.now())
      setTooBig(r.tooBig)
      if (r.changed) await reload()
      return r.state
    })()
    try {
      return await running.current
    } finally {
      running.current = null
    }
  }, [user, reload, refresh])

  useEffect(() => {
    void refresh()
    const again = () => document.visibilityState === 'visible' && void refresh()
    addEventListener('online', again)
    return () => removeEventListener('online', again)
  }, [refresh])

  // Ao entrar, ao mudar algo aqui e ao voltar para o app.
  useEffect(() => {
    if (!user) return
    const auto = () => {
      if (document.visibilityState !== 'visible' || practicing()) return
      const link = readLink()
      if (!link || link.user === user) void syncAccount()
      else setState('other')
    }
    const soon = setTimeout(auto, 2000)
    document.addEventListener('visibilitychange', auto)
    addEventListener('online', auto)
    addEventListener('hashchange', auto)
    return () => {
      clearTimeout(soon)
      document.removeEventListener('visibilitychange', auto)
      removeEventListener('online', auto)
      removeEventListener('hashchange', auto)
    }
  }, [user, attempts, practice, settings, songs, workouts, syncAccount])

  return <AccountContext value={{ info, ai: (info?.ready && info.ai) || local, sync: state, last, tooBig, refresh, syncAccount }}>{children}</AccountContext>
}
