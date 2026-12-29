import { useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { KEYS_LOW, type Play } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'

interface Props {
  keys: number
  lit: Play[]
  targets?: Play[]
  label: string
  /** Quando as teclas servem para escolher uma nota. */
  onPick?: (midi: number) => void
}

const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)

const NARROW = '(max-width: 560px)'
const watch = (tell: () => void) => {
  const m = matchMedia(NARROW)
  m.addEventListener('change', tell)
  return () => m.removeEventListener('change', tell)
}
/** Quantas teclas brancas cabem de perto, com nome e dedo legíveis. */
const CLOSE = 10

/** Teclado inteiro da escaleta, com o dedo sugerido na tecla pedida. */
export function KeyboardView({ keys, lit, targets = [], label, onPick }: Props) {
  const all = Array.from({ length: keys }, (_, i) => KEYS_LOW + i)
  const whites = all.filter((m) => !isBlack(m))
  const w = 960 / whites.length
  const x = (midi: number) => 20 + whites.findIndex((m) => m >= midi) * w
  // Em pé no celular, o teclado inteiro teria letras de cinco pontos: mostra só a região em uso, e ela só anda quando a nota sai de vista.
  const narrow = useSyncExternalStore(watch, () => matchMedia(NARROW).matches, () => false) && !onPick
  const [from, setFrom] = useState(4)
  const used = (targets.length ? targets : lit).map((p) => whites.findIndex((m) => m >= p.midi)).filter((i) => i >= 0)
  const [first, last] = [Math.min(...used), Math.max(...used)]
  const close = narrow && (!used.length || last - first < CLOSE)
  if (close && used.length && (first < from || last >= from + CLOSE)) {
    setFrom(Math.max(0, Math.min(whites.length - CLOSE, Math.round((first + last + 1 - CLOSE) / 2))))
  }
  const view = close ? `${14 + from * w} 0 ${CLOSE * w + 10} 256` : '0 0 1000 256'
  const key = (midi: number) => {
    const black = isBlack(midi)
    const on = lit.find((p) => p.midi === midi)
    const wanted = targets.find((p) => p.midi === midi)
    const width = black ? w * 0.62 : w - 3
    const left = black ? x(midi) - width / 2 - 1 : x(midi)
    const height = black ? 118 : 190
    const finger = (wanted ?? on)?.finger
    const { name } = noteName(midi)
    return (
      <g key={midi} className={`pkey ${black ? 'black' : 'white'} ${on ? 'on' : ''} ${wanted ? 'wanted' : ''}`} {...(onPick ? {
        // Clique, e não toque: arrastar o teclado para o lado não pode escrever notas.
        role: 'button', tabIndex: 0, 'aria-label': `${name} ${Math.floor(midi / 12) - 1}`, onClick: () => onPick(midi),
        onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(midi) } },
      } : {})}>
        <rect x={left} y="46" width={width} height={height} rx={black ? 5 : 8} />
        {!black && (midi % 12 === 0 || wanted || on) && <text className="key-name" x={left + width / 2} y="222" textAnchor="middle">{name}</text>}
        {finger && (
          <>
            <circle cx={left + width / 2} cy={black ? 142 : 184} r="17" />
            <text className="key-finger" x={left + width / 2} y={black ? 149 : 191} textAnchor="middle">{finger}</text>
          </>
        )}
      </g>
    )
  }
  return (
    <svg className={`keyboard ${close ? 'close' : ''}`} viewBox={view} role={onPick ? 'group' : 'img'} aria-label={targets.length ? `${label} Tecla ${targets.map((p) => p.label).join(', ')}.` : label}>
      <defs>
        <linearGradient id="case" x2="0" y2="1"><stop offset="0" stopColor="#f05a3c" /><stop offset=".16" stopColor="#d23c20" /><stop offset="1" stopColor="#9c2410" /></linearGradient>
        <linearGradient id="ivory" x2="0" y2="1"><stop offset="0" stopColor="#d9d4c6" /><stop offset=".1" stopColor="#f8f5ec" /><stop offset=".93" stopColor="#fffefa" /><stop offset="1" stopColor="#cfc9b8" /></linearGradient>
        <linearGradient id="ebony" x2="0" y2="1"><stop offset="0" stopColor="#0b0e0d" /><stop offset=".84" stopColor="#38413e" /><stop offset=".9" stopColor="#1a201e" /><stop offset="1" stopColor="#060807" /></linearGradient>
      </defs>
      <rect x="4" y="8" width="992" height="244" rx="26" fill="url(#case)" />
      <rect x="15" y="41" width="970" height="200" rx="9" fill="#160603" />
      <text className="harp-brand light" x="28" y="32">Fôlego</text>
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={560 + i * 34} y="21" width="22" height="7" rx="3.5" fill="#6d1505" />)}
      {all.filter((m) => !isBlack(m)).map(key)}
      {all.filter(isBlack).map(key)}
    </svg>
  )
}
