import type { ReactNode } from 'react'
import type { Badge } from '../coach/badges.ts'

const INKS: [string, string, string][] = [
  ['#c24a22', '#ffd3b8', '#ffc629'], ['#0b7554', '#bff0c9', '#ffc629'], ['#2b5f9e', '#c5dfff', '#ffd98a'],
  ['#a82a35', '#ffc9c4', '#ffe08a'], ['#26365f', '#86a7ee', '#ff9a6b'], ['#c98a12', '#fff3d1', '#0b2720'], ['#5a4a8a', '#cdbff2', '#ffd98a'],
]
const times = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i))
const star = 'M50 12 61 37 88 40 68 58 74 85 50 71 26 85 32 58 12 40 39 37Z'
const ART: Record<string, ReactNode> = {
  som: <>{times(4, (i) => <path key={i} d={`M${38 + i * 14} ${36 - i * 7}q${10 + i * 4} ${14 + i * 7} 0 ${28 + i * 14}`} stroke={i % 2 ? 'var(--c)' : 'var(--b)'} strokeWidth="8" fill="none" strokeLinecap="round" />)}<circle cx="20" cy="50" r="10" fill="var(--b)" /></>,
  dia5: times(5, (i) => <rect key={i} x={10 + i * 17} y={66 - i * 11} width="12" height={22 + i * 11} rx="3" fill={i === 4 ? 'var(--c)' : 'var(--b)'} />),
  musica1: <><circle cx="50" cy="50" r="38" fill="var(--b)" /><circle cx="50" cy="50" r="15" fill="var(--c)" /><circle cx="50" cy="50" r="4" fill="var(--a)" /></>,
  semana1: <><circle cx="50" cy="50" r="24" fill="var(--c)" />{times(7, (i) => <rect key={i} x="45" y="6" width="10" height="15" rx="5" fill="var(--b)" transform={`rotate(${i * 51.4} 50 50)`} />)}</>,
  estrela: <path d={star} fill="var(--c)" />,
  musica5: times(5, (i) => <rect key={i} x={14 + i * 6} y={14 + i * 9} width="48" height="36" rx="4" fill={i === 4 ? 'var(--c)' : 'var(--b)'} stroke="var(--a)" strokeWidth="3" />),
  ouvido: <>{times(4, (i) => <circle key={i} cx="50" cy="50" r={40 - i * 10} fill={i % 2 ? 'var(--a)' : i ? 'var(--c)' : 'var(--b)'} />)}</>,
  livre: times(3, (i) => <path key={i} d={`M8 ${30 + i * 20}q21-24 42 0t42 0`} stroke={i === 1 ? 'var(--c)' : 'var(--b)'} strokeWidth="9" fill="none" strokeLinecap="round" />),
  dia20: times(20, (i) => <circle key={i} cx={18 + (i % 5) * 16} cy={24 + Math.floor(i / 5) * 17} r="6" fill={i % 6 ? 'var(--b)' : 'var(--c)'} />),
  semana4: times(4, (i) => <path key={i} d="M50 50V12a24 24 0 0 1 0 38Z" fill={i % 2 ? 'var(--c)' : 'var(--b)'} transform={`rotate(${i * 90} 50 50)`} />),
  trio: <><rect x="12" y="20" width="76" height="16" rx="4" fill="var(--b)" /><path d="M12 48h68l8 7-8 7H12Z" fill="var(--c)" /><rect x="12" y="74" width="76" height="14" rx="4" fill="var(--b)" />{times(5, (i) => <rect key={i} x={22 + i * 13} y="74" width="6" height="8" fill="var(--a)" />)}</>,
  hora10: <><circle cx="50" cy="50" r="38" fill="var(--b)" /><path d="M50 24v28l18 12" stroke="var(--a)" strokeWidth="9" fill="none" strokeLinecap="round" /></>,
  musica20: times(8, (i) => <circle key={i} cx="50" cy="19" r="11" fill={i % 2 ? 'var(--c)' : 'var(--b)'} transform={`rotate(${i * 45} 50 50)`} />),
  dia100: <text x="50" y="66" textAnchor="middle" fill="var(--c)" style={{ font: '900 46px "Archivo Variable"', fontStretch: '62%' }}>100</text>,
}

const [W, H, STEP, BITE] = [104, 120, 8, 2.7]
/** Picote: mordidas redondas em passo que divide a medida exata, então os cantos sempre fecham. */
const PERF = (() => {
  const side = (count: number, dx: number, dy: number) => times(count, () => `l${dx * (STEP / 2 - BITE)} ${dy * (STEP / 2 - BITE)}a${BITE} ${BITE} 0 0 0 ${dx * 2 * BITE} ${dy * 2 * BITE}l${dx * (STEP / 2 - BITE)} ${dy * (STEP / 2 - BITE)}`).join('')
  return `path('M0 0${side(W / STEP, 1, 0)}${side(H / STEP, 0, 1)}${side(W / STEP, -1, 0)}${side(H / STEP, 0, -1)}Z')`
})()

/** Selos de correio: os ganhos vêm impressos, os outros mostram quanto falta. */
export function Stamps({ list }: { list: Badge[] }) {
  return (
    <ul className="stamps" tabIndex={0} aria-label="Selos" style={{ '--perf': PERF } as React.CSSProperties}>
      {list.map((b, i) => {
        const got = b.have >= b.need
        const [a, bb, c] = INKS[i % INKS.length]!
        return (
          <li key={b.id} className={got ? 'got' : ''} style={{ '--a': a, '--b': bb, '--c': c, '--part': b.have / b.need, '--lean': `${((i * 37) % 7) - 3}deg` } as React.CSSProperties}>
            <span className="stamp-shade" aria-hidden="true"><div className="stamp"><div>{got ? <svg viewBox="0 0 100 100">{ART[b.id]}</svg> : [0, 1].map((n) => <svg key={n} className="due" viewBox="0 0 100 100">{ART[b.id]}</svg>)}</div></div></span>
            <strong>{b.name}</strong>
            <small>{b.text}{got && <span className="unseen">. Conquistado</span>}</small>
            {!got && b.need > 1 && <em>{b.have} de {b.need}</em>}
          </li>
        )
      })}
    </ul>
  )
}
