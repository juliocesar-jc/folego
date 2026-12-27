import type { ReactNode } from 'react'
import { useAccount } from '../store/account.tsx'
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

/** Marca: três sopros saindo de um furo. */
export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="4" fill="#0b2720" />
        <rect x="6" y="10" width="7" height="12" fill="#ffc629" />
        <path d="M17 11.500h9M17 16h5.500M17 20.500h9" stroke="#fff" strokeWidth="2.800" />
      </svg>
      Fôlego
    </span>
  )
}

export function Shell({ at, children }: { at: string; children: ReactNode }) {
  const { info } = useAccount()
  const tabs = info?.ready && info.person ? [...TABS.slice(0, 4), FRIENDS, ...TABS.slice(4)] : TABS
  return (
    <div className="shell">
      <nav aria-label="Principal">
        <Logo />
        {tabs.map((t) => (
          <a key={t.path} className={t === FRIENDS ? 'tab only-wide' : 'tab'} href={`#/${t.path}`} aria-current={t.path === at ? 'page' : undefined} onClick={() => t.path === at && scrollTo({ top: 0, behavior: 'smooth' })}>
            <Icon name={t.icon} fill={t.path === at} />
            <span>{t.name}</span>
          </a>
        ))}
        <InstrumentPicker />
      </nav>
      <div className="screen">{children}</div>
    </div>
  )
}
