import type { ReactNode } from 'react'
import { useSocial } from '../social/social.tsx'
import { useAccount } from '../store/account.tsx'
import { Enter } from './Enter.tsx'
import { Icon, type IconName } from './Icon.tsx'
import { InstrumentPicker } from './InstrumentPicker.tsx'

const TABS: { path: string; name: string; icon: IconName }[] = [
  { path: '', name: 'Hoje', icon: 'today' },
  { path: 'trilha', name: 'Trilha', icon: 'path' },
  { path: 'musicas', name: 'Músicas', icon: 'songs' },
  { path: 'progresso', name: 'Progresso', icon: 'progress' },
  { path: 'ajustes', name: 'Ajustes', icon: 'settings' },
]
/** No celular a barra já está cheia: lá, a entrada fica em Hoje, em Progresso e em Ajustes. */
const FRIENDS = { path: 'amigos', name: 'Amigos', icon: 'friends' as const }

/** Marca: o "ô" de Fôlego. O anel é a boca do instrumento e o acento é o sopro que sai dela. */
export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle className="logo-ring" cx="16" cy="20.500" r="7.600" />
        <path className="logo-breath" d="M8.600 9.400L16 4.200L23.400 9.400" />
      </svg>
      Fôlego
    </span>
  )
}

export function Shell({ at, children }: { at: string; children: ReactNode }) {
  const { info } = useAccount()
  const { unread } = useSocial()
  const tabs = info?.ready && info.person ? [...TABS.slice(0, 4), FRIENDS, ...TABS.slice(4)] : TABS
  return (
    <div className="shell">
      <nav aria-label="Principal">
        <Logo />
        {tabs.map((t) => (
          <a key={t.path} className={t === FRIENDS ? 'tab only-wide' : 'tab'} href={`#/${t.path}`} aria-current={t.path === at ? 'page' : undefined} onClick={() => t.path === at && scrollTo({ top: 0, behavior: 'smooth' })}>
            <Icon name={t.icon} fill={t.path === at} />
            <span>{t.name}</span>
            {/* No celular, Amigos mora dentro de Progresso: o aviso aparece ali. */}
            {t.path === 'progresso' && info?.ready && info.person && unread > 0 && <span className="news-dot only-narrow"><span className="unseen">, {unread} {unread === 1 ? 'mensagem nova' : 'mensagens novas'} em Amigos</span></span>}
            {t === FRIENDS && unread > 0 && <><span className="news-count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span><span className="unseen">, {unread} {unread === 1 ? 'mensagem nova' : 'mensagens novas'}</span></>}
          </a>
        ))}
        <InstrumentPicker />
        {info?.ready && !info.person && <div className="nav-enter only-wide"><Enter className="quiet">Entrar</Enter></div>}
      </nav>
      <div className="screen">{children}</div>
    </div>
  )
}
