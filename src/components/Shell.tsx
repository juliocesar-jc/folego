import type { ReactNode } from 'react'
import { INSTRUMENTS } from '../music/instrument.ts'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'
import { Icon, type IconName } from './Icon.tsx'
import { Photo } from './Photo.tsx'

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
        <rect width="32" height="32" rx="9" fill="#0e3b31" />
        <rect x="6" y="11" width="7" height="10" rx="2.2" fill="#f4b73f" />
        <path d="M17 11.500h8M17 16h5.500M17 20.500h8" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" />
      </svg>
      Fôlego
    </span>
  )
}

export function Shell({ at, children }: { at: string; children: ReactNode }) {
  const { instrument: inst } = useStore()
  const { info } = useAccount()
  const tabs = info?.ready && info.person ? [...TABS.slice(0, 4), FRIENDS, ...TABS.slice(4)] : TABS
  return (
    <div className="shell">
      <nav aria-label="Principal">
        <Logo />
        {tabs.map((t) => (
          <a key={t.path} className={t === FRIENDS ? 'tab only-wide' : 'tab'} href={`#/${t.path}`} aria-current={t.path === at ? 'page' : undefined}>
            <Icon name={t.icon} fill={t.path === at} />
            <span>{t.name}</span>
          </a>
        ))}
        <a className="with" href="#/ajustes">
          <Photo of={inst.id} mini />
          <span><strong>{INSTRUMENTS[inst.id].name}</strong> {inst.id === 'gaita' && `em ${inst.harp.label.name} (${inst.harp.label.letter})`}<span className={inst.id === 'gaita' ? 'unseen' : ''}> Trocar</span></span>
        </a>
      </nav>
      <main className="page">{children}</main>
    </div>
  )
}
