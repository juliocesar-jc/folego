import { useMemo } from 'react'
import type { Song, Style } from '../music/song.ts'

type Ink = [field: string, notes: string, accent: string]
/** Campo, notas e nota de destaque. Cada estilo tem três tiragens, para a estante não ficar repetida. */
const INK: Record<Style, [Ink, Ink, Ink]> = {
  infantil: [['#f2b233', '#7a3d06', '#fff6dc'], ['#f7d06b', '#c4551d', '#4a2203'], ['#e8873a', '#ffe3b8', '#4a1a03']],
  brasileira: [['#1f8a5b', '#bff0c9', '#ffd451'], ['#0f5c46', '#6fd3a0', '#ffc93f'], ['#8cc152', '#0e4a37', '#fff3b8']],
  folk: [['#d4582f', '#ffd3b8', '#3b1206'], ['#8f3a22', '#f0a27f', '#ffe0a3'], ['#e9b48c', '#93381a', '#2f0f05']],
  classica: [['#2b5f9e', '#c5dfff', '#ffd98a'], ['#9cc4ea', '#1c4a80', '#fffdf2'], ['#1d3f6e', '#7fb0e8', '#ffc3a0']],
  celta: [['#7c9a2e', '#f0f6cf', '#27370a'], ['#37611f', '#b9dc86', '#ffe28a'], ['#cfd98a', '#4c6a16', '#1d2c05']],
  blues: [['#26365f', '#86a7ee', '#ff9a6b'], ['#3d57a8', '#cfdcff', '#ffd98a'], ['#182443', '#5f82d6', '#ffb48f']],
  natal: [['#a82a35', '#ffc9c4', '#ffe08a'], ['#17614a', '#a9e0c4', '#ff9d8f'], ['#7c1c2b', '#f0929a', '#fff0c2']],
  hinos: [['#5a4a8a', '#cdbff2', '#ffd98a'], ['#8c7cc0', '#f1ebff', '#2c1f5c'], ['#3a2f63', '#a392dc', '#ffc3a0']],
  dancas: [['#8a5a1f', '#f3d49a', '#fff6dc'], ['#c99a4b', '#4d2d07', '#fff3d1'], ['#5f3a10', '#d9a964', '#ffe28a']],
  propria: [['#4a5c58', '#cfe0da', '#ffc629'], ['#6d7f7a', '#eef5f2', '#ffd98a'], ['#33433f', '#9db5ad', '#ffb48f']],
}
/** O que a capa precisa: serve para uma música inteira ou só para a linha do índice. */
export type CoverOf = Pick<Song, 'id' | 'style' | 'beatsPerBar' | 'notes'>
const inkOf = ({ id, style }: Pick<Song, 'id' | 'style'>): Ink => INK[style][[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 3]!
export const coverField = (song: Pick<Song, 'id' | 'style'>) => inkOf(song)[0]

const [W, H, LANES] = [160, 100, 6]

/** A capa é o começo da própria melodia: comprimento é duração, altura é a nota. */
export function SongCover({ song, wide = false }: { song: CoverOf; wide?: boolean }) {
  const [field, notes, accent] = inkOf(song)
  const width = wide ? 240 : W
  const bars = useMemo(() => {
    const span = song.beatsPerBar * Math.max(2, Math.round((wide ? 14 : 9) / song.beatsPerBar))
    const part = song.notes.filter((n) => n.start < span)
    if (!part.length) return []
    const low = Math.min(...part.map((n) => n.midi))
    const high = Math.max(...part.map((n) => n.midi))
    const unit = (width - 10) / span
    const lane = H / (LANES + 2)
    return part.map((n) => ({
      x: 10 + n.start * unit, w: Math.max(lane * 0.86, n.beats * unit - 2), h: lane * 0.86, top: n.midi === high,
      y: H - lane * 1.95 - ((n.midi - low) / Math.max(1, high - low)) * lane * (LANES - 1),
    }))
  }, [song, wide, width])
  return (
    <svg className="cover" viewBox={`0 0 ${width} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width={width} height={H} fill={field} />
      {bars.map((b, i) => <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx="1.5" fill={b.top ? accent : notes} />)}
    </svg>
  )
}

const SLEEVES: [string, string, string][] = [
  ['#26365f', '#86a7ee', '#ff9a6b'], ['#8f3a22', '#f0a27f', '#ffe0a3'], ['#17614a', '#a9e0c4', '#ffc93f'], ['#5a2a55', '#e3a9d8', '#ffd98a'],
  ['#2b5f9e', '#c5dfff', '#ffd98a'], ['#7a5210', '#f4cf7e', '#fff3d1'], ['#33433f', '#9db5ad', '#f4b73f'], ['#7c1c2b', '#f0929a', '#fff0c2'],
]
const sleeveOf = (title: string) => SLEEVES[[...title].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % SLEEVES.length]!
export const sleeveField = (title: string) => sleeveOf(title)[0]

/** Música que o app conhece de nome, mas ainda sem melodia: um disco esperando para tocar. */
export function Sleeve({ title }: { title: string }) {
  const [field, ring, dot] = sleeveOf(title)
  return (
    <svg className="cover" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width={W} height={H} fill={field} />
      <g fill="none" stroke={ring} strokeWidth="2.4">
        {[44, 36, 28, 20].map((r, i) => <circle key={r} cx={W * 0.62} cy={H / 2} r={r} opacity={0.35 + i * 0.18} />)}
      </g>
      <circle cx={W * 0.62} cy={H / 2} r="11" fill={dot} />
      <circle cx={W * 0.62} cy={H / 2} r="2.6" fill={field} />
    </svg>
  )
}
