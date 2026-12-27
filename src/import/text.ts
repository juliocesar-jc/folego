import { plain } from '../text.ts'
import { buildHarp, midiOn, parseTab, tab } from '../music/harmonica.ts'

const SOLFEGE: Record<string, number> = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 }
const LETTER: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
const MODEL = buildHarp('C')

export interface Pasted {
  /** Alturas no modelo em Dó. */
  midis: number[]
  /** Posições exatas, quando é tablatura. */
  tabs?: string[]
  /** Tablatura de gaita ou nomes de notas. */
  kind: 'tab' | 'notes'
  /** Trechos que o app não entendeu. */
  ignored: string[]
  /** O que vem depois de cada nota no texto: nada, um espaço maior ou o fim da linha. Serve para supor o ritmo. */
  gaps?: Gap[]
}

export type Gap = 'none' | 'space' | 'line'

/** Troca as variações comuns da internet pelo formato do app. */
const normalize = (t: string) =>
  t.replace(/[−–]/g, '-').replace(/[’´`′]/g, "'").replace(/["”″]/g, "''").replace(/^\+/, '')
    .replace(/^\((-?\d+)\)$/, '$1').replace(/^(\d+)-$/, '-$1').replace(/^(\d+)([BD])$/i, (_, n, d) => (d.toUpperCase() === 'D' ? `-${n}` : n))
    .replace(/^(-?\d+)(b{1,3})$/, (_, n, b) => n + "'".repeat(b.length))


function noteOf(token: string, before: number): number | null {
  const m = /^([a-g]|do|re|mi|fa|sol|la|si)([#♯b♭]?)(\d?)$/.exec(plain(token))
  if (!m) return null
  const step = (SOLFEGE[m[1]!] ?? LETTER[m[1]!])! + (/[#♯]/.test(m[2]!) ? 1 : m[2] ? -1 : 0)
  if (m[3]) return (Number(m[3]) + 1) * 12 + step
  // Sem oitava, a nota mais próxima da anterior.
  const up = before + ((((step - before) % 12) + 12) % 12)
  return up - before > 6 ? up - 12 : up
}

/** Lê tablatura ou nomes de notas no meio de um texto, pulando a letra da música. */
export function readText(source: string): Pasted {
  const tabs: { midi: number; tab: string; gap: Gap }[] = []
  const names: { midi: number; gap: Gap }[] = []
  const ignored: string[] = []
  for (const line of source.split('\n')) {
    // Barra, vírgula ou espaço maior separam grupos: quem escreveu quis mostrar uma respiração.
    const parts = [...line.matchAll(/([^\s|,;]+)([\s|,;]*)/g)]
    const tokens = parts.map((m) => m[1]!)
    if (!tokens.length) continue
    const gapAt = (i: number): Gap => (i === tokens.length - 1 ? 'line' : /[|,;]|\s{2,}/.test(parts[i]![2]!) ? 'space' : 'none')
    const spots = tokens.map((t) => parseTab(normalize(t)))
    const known = spots.filter((s) => s !== null).length
    let last = names.at(-1)?.midi ?? 72
    const notes = tokens.map((t) => {
      const midi = noteOf(t, last)
      if (midi !== null) last = midi
      return midi
    })
    const named = notes.filter((n) => n !== null).length
    // Linha de letra: quase nada nela é nota.
    if (Math.max(known, named) < tokens.length * 0.6) continue
    if (known >= named) tabs.push(...spots.flatMap((s, i) => (s ? [{ midi: midiOn(MODEL, s), tab: tab(s), gap: gapAt(i) }] : [])))
    else names.push(...notes.flatMap((midi, i) => (midi === null ? [] : [{ midi, gap: gapAt(i) }])))
    // Um trecho ignorado no fim da linha não pode levar o fim da frase embora.
    const written = known >= named ? tabs : names
    if (written.length) written.at(-1)!.gap = 'line'
    ignored.push(...tokens.filter((_, i) => (known >= named ? spots[i] : notes[i]) === null))
  }
  const written = tabs.length >= names.length ? tabs : names
  const found = { midis: written.map((n) => n.midi), gaps: written.map((n) => n.gap), ignored }
  return written === tabs ? { ...found, tabs: tabs.map((t) => t.tab), kind: 'tab' } : { ...found, kind: 'notes' }
}
