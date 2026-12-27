import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Social } from '../../shared/social.ts'
import { weekStart } from '../coach/days.ts'
import { trainedDays } from '../coach/progress.ts'
import { findSong } from '../content/songs.ts'
import { go } from '../router.ts'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import { milestones } from './milestones.ts'

interface SocialState {
  /** null enquanto não se sabe, ou sem conta. */
  social: Social | null
  failed: boolean
  refresh: () => Promise<void>
  /** Manda um pedido e atualiza a tela com a resposta. Devolve o motivo, se não deu certo. */
  act: (method: 'POST' | 'PUT' | 'DELETE', path: string, body?: object) => Promise<string | null>
}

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
  const user = info?.ready ? info.person?.id : undefined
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
    if (!user) return
    void refresh()
    const code = sessionStorage.getItem(WAITING)
    if (!code) return
    sessionStorage.removeItem(WAITING)
    go(`amigos/${code}`)
  }, [user, refresh])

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

  const value = useMemo(() => ({ social, failed, refresh, act: ask }), [social, failed, refresh, ask])
  return <SocialContext value={value}>{children}</SocialContext>
}
