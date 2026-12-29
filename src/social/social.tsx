import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Social } from '../../shared/social.ts'
import { weekStart } from '../coach/days.ts'
import { trainedDays } from '../coach/progress.ts'
import { findSong } from '../content/songs.ts'
import { ALERTS, deviceSecret, stopAlerts } from '../push.ts'
import { go } from '../router.ts'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import { forgetChats } from './chat.ts'
import { milestones } from './milestones.ts'

interface SocialState {
  /** null enquanto não se sabe, ou sem conta. */
  social: Social | null
  failed: boolean
  refresh: () => Promise<void>
  /** Manda um pedido e atualiza a tela com a resposta. Devolve o motivo, se não deu certo. */
  act: (method: 'POST' | 'PUT' | 'DELETE', path: string, body?: object) => Promise<string | null>
  /** Mensagens não lidas, de todos os amigos. */
  unread: number
  /** Aviso de mensagem neste aparelho. */
  alerts: boolean
  setAlerts: (on: boolean) => Promise<string | null>
}

const CHECK_EVERY = 60_000

const SocialContext = createContext<SocialState | null>(null)
export function useSocial(): SocialState {
  const state = useContext(SocialContext)
  if (!state) throw new Error('useSocial fora do SocialProvider')
  return state
}

const WAITING = 'folego:amigo'
/** O link de um amigo espera a pessoa entrar na conta. */
export const keepCode = (code: string) => sessionStorage.setItem(WAITING, code)

export function SocialProvider({ children }: { children: ReactNode }) {
  const { info } = useAccount()
  const { attempts, practice, settings, today } = useStore()
  const user = info?.ready && info.person?.agreed ? info.person.id : undefined
  const [social, setSocial] = useState<Social | null>(null)
  const [failed, setFailed] = useState(false)
  const sent = useRef('')

  const ask = useCallback(async (method: string, path: string, body?: object): Promise<string | null> => {
    try {
      const r = await fetch(`/api/social${path}`, { method, ...(method === 'GET' ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) }) })
      const answer = (await r.json()) as Social & { error?: string }
      if (!r.ok) return answer.error ?? 'erro'
      setSocial(answer)
      setFailed(false)
      return null
    } catch {
      return 'sem conexão'
    }
  }, [])
  const refresh = useCallback(async () => setFailed((await ask('GET', '')) !== null), [ask])

  useEffect(() => {
    sent.current = ''
    setSocial(null)
    // Conversa e rascunho são da conta, não do aparelho.
    forgetChats()
    if (!user) return
    void refresh()
    const code = sessionStorage.getItem(WAITING)
    if (!code) return
    sessionStorage.removeItem(WAITING)
    go(`amigos/${code}`)
  }, [user, refresh])

  const open = Boolean(social?.profile)
  // Mensagem nova aparece sem recarregar, mas nunca no meio de um exercício.
  useEffect(() => {
    if (!user || !open) return
    const look = () => { if (document.visibilityState === 'visible' && !document.querySelector('.play')) void refresh() }
    const id = setInterval(look, CHECK_EVERY)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', look)
    }
  }, [user, open, refresh])

  const [owner, setOwner] = useState(() => localStorage.getItem(ALERTS))
  const keepOwner = useCallback((id: string | null) => {
    if (id) localStorage.setItem(ALERTS, id)
    else localStorage.removeItem(ALERTS)
    setOwner(id)
  }, [])
  const alerts = open && user !== undefined && owner === user
  const setAlerts = useCallback(async (on: boolean) => {
    if (!on) {
      try {
        await stopAlerts()
      } catch {
        return 'sem conexão'
      }
      setOwner(null)
      return null
    }
    const problem = await ask('POST', '/notify', { device: deviceSecret() ?? '' })
    if (problem === 'sem lembrete') keepOwner(null)
    if (!problem) keepOwner(user ?? null)
    return problem
  }, [ask, keepOwner, user])
  const reminding = settings.reminder.on
  // Desligar os lembretes apaga o aparelho do servidor, e o aviso de mensagem vai junto.
  useEffect(() => setOwner(localStorage.getItem(ALERTS)), [reminding])
  // Ao abrir, a chave na tela e o servidor voltam a concordar: o perfil pode ter sido refeito, ou a conta ser outra.
  const known = social !== null
  useEffect(() => {
    const saved = localStorage.getItem(ALERTS)
    if (!user || !known || !saved) return
    void setAlerts(open && saved === user)
  }, [user, known, open, setAlerts])

  const since = social?.profile?.since
  const share = social?.profile?.share
  const news = useMemo(() => {
    if (since === undefined) return null
    const trained = trainedDays(practice)
    const week = weekStart(today)
    return JSON.stringify({
      week, goal: settings.goal, days: share ? [...trained].filter((d) => weekStart(d) === week).length : 0,
      posts: share ? milestones({ attempts, trained, goal: settings.goal, since, isPublic: (id) => findSong(id)?.own === undefined && findSong(id) !== undefined }) : [],
    })
  }, [since, share, attempts, practice, settings.goal, today])
  useEffect(() => {
    if (!news || news === sent.current) return
    const id = setTimeout(() => {
      // No meio de um exercício nada muda na tela.
      if (document.querySelector('.play')) return
      void ask('POST', '/post', JSON.parse(news) as object).then((problem) => {
        if (!problem) sent.current = news
      })
    }, 2500)
    return () => clearTimeout(id)
  }, [news, ask])

  const value = useMemo(() => ({ social, failed, refresh, act: ask, unread: social?.friends.reduce((n, f) => n + f.unread, 0) ?? 0, alerts, setAlerts }), [social, failed, refresh, ask, alerts, setAlerts])
  return <SocialContext value={value}>{children}</SocialContext>
}
