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
}

/** Troca as variações comuns da internet pelo formato do app. */
const normalize = (t: string) =>
  t.replace(/[−–]/g, '-').replace(/[’´`′]/g, "'").replace(/["”″]/g, "''").replace(/^\+/, '')
    .replace(/^\((-?\d+)\)$/, '$1').replace(/^(\d+)-$/, '-$1').replace(/^(\d+)([BD])$/i, (_, n, d) => (d.toUpperCase() === 'D' ? `-${n}` : n))
    .replace(/^(-?\d+)(b{1,3})$/, (_, n, b) => n + "'".repeat(b.length))

const plain = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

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
  const tabs: { midi: number; tab: string }[] = []
  const names: number[] = []
  const ignored: string[] = []
  for (const line of source.split('\n')) {
    const tokens = line.replace(/[|,;]/g, ' ').split(/\s+/).filter(Boolean)
    if (!tokens.length) continue
    const spots = tokens.map((t) => parseTab(normalize(t)))
    const known = spots.filter((s) => s !== null).length
    let last = names.at(-1) ?? 72
    const notes = tokens.map((t) => {
      const midi = noteOf(t, last)
      if (midi !== null) last = midi
      return midi
    })
    const named = notes.filter((n) => n !== null).length
    // Linha de letra: quase nada nela é nota.
    if (Math.max(known, named) < tokens.length * 0.6) continue
    if (known >= named) tabs.push(...spots.flatMap((s) => (s ? [{ midi: midiOn(MODEL, s), tab: tab(s) }] : [])))
    else names.push(...notes.filter((n) => n !== null))
    ignored.push(...tokens.filter((_, i) => (known >= named ? spots[i] : notes[i]) === null))
  }
  return tabs.length >= names.length ? { midis: tabs.map((t) => t.midi), tabs: tabs.map((t) => t.tab), kind: 'tab', ignored } : { midis: names, kind: 'notes', ignored }
}
