import type { ReactNode } from 'react'
import { CLEF, FLAT, NATURAL, SHARP } from './glyphs.ts'
import { lineOf, type Spelled } from './theory.ts'

/** Meio espaço da pauta: um degrau. */
const HALF = 5
const GLYPH = (HALF * 2) / 7.75
const y = (line: number) => (8 - line) * HALF

interface Props {
  notes: Spelled[]
  flute: boolean
  label: string
  /** Nota acesa. */
  at?: number | null
  /** Notas em que a pessoa tropeçou: ganham um círculo a lápis. */
  slips?: Set<number>
  /** Largura de cada nota, em unidades da pauta. */
  gap?: number
  /** Notas empilhadas, como um acorde, depois das outras. */
  stack?: Spelled[]
  /** Região que precisa caber, em degraus, para a pauta não pular de tamanho entre uma nota e outra. */
  reach?: [low: number, high: number]
  /** Lugar de cada nota em x, quando ela fica alinhada com outro desenho. */
  xs?: number[]
  /** Largura total, com `xs`. */
  width?: number
  /** Espaço para o que vai embaixo da pauta. */
  below?: number
  /** Desenhado embaixo da pauta, nas mesmas medidas. */
  children?: ReactNode
}

function Head({ line, x, sign, natural, on, slip = false }: { line: number; x: number; sign: number; natural: boolean; on: boolean; slip?: boolean }) {
  const ledgers: number[] = []
  for (let l = -2; l >= line; l -= 2) ledgers.push(l)
  for (let l = 10; l <= line; l += 2) ledgers.push(l)
  const up = line < 4
  return (
    <g className={on ? 'head on' : 'head'} transform={`translate(${x} ${y(line)})`}>
      {ledgers.map((l) => <path key={l} className="ledger" d={`M-10 ${y(l) - y(line)}h20`} />)}
      {(sign !== 0 || natural) && <path className="sign" transform={`translate(${sign < 0 ? -17 : -18.5} 0) scale(${GLYPH})`} d={sign > 0 ? SHARP : sign < 0 ? FLAT : NATURAL} />}
      <ellipse rx="6.3" ry="4.5" transform="rotate(-22)" />
      <path className="stem" d={up ? 'M5.7 -1.6v-30' : 'M-5.7 1.6v30'} />
      {slip && <ellipse className="slip" rx="14" ry="12.5" transform="rotate(-12)" />}
    </g>
  )
}

/** A pauta da prancha, com as notas onde se escrevem. Cada alteração vem sempre ao lado da nota: aqui não há armadura para lembrar. */
export function StaffLine({ notes, flute, label, at = null, slips, gap = 34, stack = [], reach, xs, width, below = 0, children }: Props) {
  const lines = [...notes, ...stack].map((s) => lineOf(s, flute))
  const [low, high] = reach ?? [Math.min(-1, ...lines), Math.max(9, ...lines)]
  const START = 62
  const place = (i: number) => xs?.[i] ?? START + i * gap
  const wide = width ?? place(notes.length - 1 + (stack.length ? 1.15 : 0)) + 26
  // A haste sobe ou desce sete degraus; a clave passa um tanto dos dois lados.
  const top = Math.min(-15, y(high) - 8)
  const bottom = Math.max(54, y(low) + 13, below)
  // Dentro da mesma linha, um bequadro desfaz o acidente que veio antes. Na tabela cada nota vale por si.
  const altered = new Map<number, number>()
  return (
    <svg className="staffline" viewBox={`0 ${top} ${wide} ${bottom - top}`} role="img" aria-label={label}>
      <path className="lines" d={[0, 2, 4, 6, 8].map((l) => `M0 ${y(l)}H${wide}`).join('')} />
      <path className="clef" transform={`translate(6 ${y(2)}) scale(${GLYPH})`} d={CLEF} />
      {notes.map((s, i) => {
        const natural = !xs && s.sign === 0 && (altered.get(s.place) ?? 0) !== 0
        altered.set(s.place, s.sign)
        return <Head key={i} line={lineOf(s, flute)} x={place(i)} sign={s.sign} natural={natural} on={i === at} slip={slips?.has(i) ?? false} />
      })}
      {stack.length > 0 && <g>{stack.map((s, i) => <Head key={i} line={lineOf(s, flute)} x={place(notes.length + 0.15)} sign={0} natural={false} on={at === notes.length} />)}</g>}
      {children}
    </svg>
  )
}
