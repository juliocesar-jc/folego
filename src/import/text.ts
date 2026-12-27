import { plain } from '../text.ts'
import { bendsOf, buildHarp, midiOn, parseTab, tab, type Spot } from '../music/harmonica.ts'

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
  /** A primeira linha escrita antes das notas: costuma ser o nome da música. */
  heading?: string
  /** O texto é tablatura de violão, que o app não lê. */
  guitar?: boolean
}

export type Gap = 'none' | 'space' | 'line'

/** Um jeito só para os mesmos sinais: aspas, traços, setas e números dentro de bolinhas. */
const even = (t: string) =>
  t.replace(/\ufe0f/g, '').replace(/[’‘´`′ʹ]/g, "'").replace(/["”“″¨]/g, "''").replace(/[−–—‒]/g, '-').replace(/[↑▲△⬆⇧]/g, '^').replace(/[↓▼▽⬇⇩]/g, 'v').normalize('NFKC').replace(/′/g, "'")

/** Tira da linha o que não é nota: "Refrão:", "[Verso 2]", "(2x)" e "(bis)". */
const strip = (line: string) =>
  line.replace(/\[[^\]]*\p{L}{3,}[^\]]*\]/gu, ' ').replace(/^\s*\p{L}[^\d:|]{0,30}\d{0,2}\s*:/u, ' ').replace(/\(?\b[x×]\s?\d\b\)?|\(?\b\d\s?[x×](?!\w)\)?|\(bis\)/gi, ' ')

/** Como este texto marca quem sopra e quem aspira. Cada site escreve de um jeito, e o mesmo sinal muda de sentido. */
interface Style {
  /** Letras depois ou antes do número: 4B e 4D em inglês, 4S e 4A em português. */
  draw: string
  blow: string
  before: boolean
  /** Sem nenhum outro sinal, parênteses são notas aspiradas. */
  parens: boolean
}

function styleOf(text: string): Style {
  const has = (r: RegExp) => r.test(text)
  const pair = (blow: string, draw: string, before: boolean) => {
    const near = (l: string) => (before ? new RegExp(`(?<![\\p{L}\\d])${l}\\d{1,2}(?!\\d)`, 'iu') : new RegExp(`(?<!\\d)\\d{1,2}'*${l}(?!\\p{L})`, 'iu'))
    return has(near(draw)) && (has(near(blow)) || !before)
  }
  // "D4 E4 F4" são nomes de notas; "B4 D4 B5" é soprar e aspirar.
  const names = has(/(?<![\p{L}\d])[cefg][#b]?\d(?!\d)/iu)
  const found = pair('b', 'd', false) ? ['b', 'd', false] as const : pair('s', 'a', false) ? ['s', 'a', false] as const
    : !names && pair('b', 'd', true) ? ['b', 'd', true] as const : !names && pair('s', 'a', true) ? ['s', 'a', true] as const : null
  const signs = has(/(^|[\s|,;(])-\(?\d|\d'*-(?=$|[\s|,;)])|v\d|\dv/m)
  return {
    blow: found?.[0] ?? '', draw: found?.[1] ?? '', before: found?.[2] ?? false,
    parens: !found && !signs && has(/\(\s*\d/) && has(/(^|[\s|,;)])\d/m),
  }
}

const ATOM = /([+\-^v]|[a-z](?=\(?\d))?\(?(10|[1-9])('{1,3}|b{1,3}(?![a-z\d])|ob?(?![a-z]))?([+^v](?!\d)|-(?!\d)|[a-z](?!['b]*[a-z]))?('{1,3}|b{1,3})?\)?/iy

/** Os furos de um pedaço sem espaços: "4", "-3''", "4D", "-6-5-4" ou o acorde "45", de que fica a nota de cima. */
function holesIn(chunk: string, style: Style, inside: boolean): Spot[] | null {
  // Traços e tis no fim só seguram a nota.
  const text = chunk.replace(/(?:-{2,}|[~_=.*]+)(?=\)?$)/, '').replace(/^\.+/, '')
  if (/^\d{3,}$/.test(text) && !/^(\d)\1+$/.test(text) && !'123456789'.includes(text)) return null
  const spots: Spot[] = []
  const bare: boolean[] = []
  let at = 0
  let sign = ''
  while (at < text.length) {
    if (spots.length && /[.~_/]/.test(text[at]!)) {
      at++
      continue
    }
    ATOM.lastIndex = at
    const m = ATOM.exec(text)
    if (!m) return null
    const [all, before = '', number, bendA = '', after = '', bendB = ''] = m as unknown as [string, string?, string?, string?, string?, string?]
    // Furos 11 e 12 são da gaita cromática.
    if (!before && !after && /^1[12]/.test(text.slice(at))) return null
    const mark = (before || after).toLowerCase()
    let bend = `${bendA}${bendB}`.toLowerCase()
    let dir: 'blow' | 'draw' | null = mark === '-' || mark === 'v' ? 'draw' : mark === '+' || mark === '^' ? 'blow' : null
    if (/[a-z]/.test(mark) && mark !== 'v') {
      if (style.draw === mark && style.before === (before !== '')) dir = 'draw'
      else if (style.blow === mark && style.before === (before !== '')) dir = 'blow'
      else if (mark === 'b' && after) dir = 'blow'
      else return null
    }
    const over = bend.startsWith('o')
    // "4b" sem sinal: b é de "blow" quando o texto usa letras ou quando o furo não faz bend.
    if (!dir && bend === 'b' && (style.draw === 'd' || !bendsOf(Number(number), 'blow'))) {
      dir = 'blow'
      bend = ''
    }
    const glued = !before && spots.length > 0 && bare.at(-1)!
    if (!dir) dir = sign === '-' && glued ? 'draw' : style.parens && (inside || all.startsWith('(')) ? 'draw' : 'blow'
    if (before) sign = before
    else if (!glued) sign = ''
    const spot = parseTab(`${dir === 'draw' ? '-' : ''}${number}${over ? 'o' : "'".repeat(bend.length)}`)
    if (!spot) return null
    spots.push(spot)
    bare.push(!after && !bend)
    at += all.length
  }
  // Furos vizinhos colados soam juntos: a melodia é o de cima.
  const chord = spots.length > 1 && spots.every((s, i) => !i || s.hole === spots[i - 1]!.hole + 1 && s.dir === spots[0]!.dir) && /^\(?[+\-^v]?[\d/]+\)?$/.test(text)
  return chord ? spots.slice(-1) : spots.length ? spots : null
}

function noteOf(token: string, before: number): number | null {
  const m = /^\(?([a-g]|do|re|mi|fa|sol|la|si)([#♯b♭]?)(\d?)\)?[.~]*$/.exec(plain(token))
  if (!m) return null
  const step = (SOLFEGE[m[1]!] ?? LETTER[m[1]!])! + (/[#♯]/.test(m[2]!) ? 1 : m[2] ? -1 : 0)
  if (m[3]) return (Number(m[3]) + 1) * 12 + step
  // Sem oitava, a nota mais próxima da anterior.
  const up = before + ((((step - before) % 12) + 12) % 12)
  return up - before > 6 ? up - 12 : up
}

/** "Dó", "F#" ou "Dó-Ré-Mi". */
function notesIn(chunk: string, before: number): number[] | null {
  const notes: number[] = []
  for (const piece of noteOf(chunk, before) === null ? chunk.split('-').filter(Boolean) : [chunk]) {
    const midi = noteOf(piece, notes.at(-1) ?? before)
    if (midi === null) return null
    notes.push(midi)
  }
  return notes.length ? notes : null
}

const GUITAR = /^\s*[a-g][#b]?\s*[|:].*-{2,}/i
const NOT_TITLE = /https?:|www\.|\b(key|tom|harmonica|gaita|harp|capo|tab(s|bed|lature|latura)?|by|por|letra|lyrics|afina)\b/i

/** Lê tablatura ou nomes de notas no meio de um texto, pulando a letra da música. */
export function readText(source: string): Pasted {
  const lines = even(source.replace(/\r\n?/g, '\n')).split('\n')
  const guitar = lines.filter((l) => GUITAR.test(l)).length > 2
  const written = guitar ? lines.filter((l) => !GUITAR.test(l)) : lines
  const style = styleOf(written.map(strip).join('\n'))
  const tabs: { midi: number; tab: string; gap: Gap }[] = []
  const names: { midi: number; gap: Gap }[] = []
  const ignored: string[] = []
  let heading = ''
  for (const whole of written) {
    const line = strip(whole)
    // Barra, vírgula ou espaço maior separam grupos: quem escreveu quis mostrar uma respiração.
    const parts = [...line.matchAll(/([^\s|,;]+)([\s|,;]*)/g)].filter((m) => /[\p{L}\d]/u.test(m[1]!))
    const tokens = parts.map((m) => m[1]!)
    const title = !tabs.length && !names.length && !heading && /\p{L}{2}/u.test(whole) && whole.trim().length <= 80 && !NOT_TITLE.test(whole) ? whole.trim() : ''
    if (!tokens.length) {
      heading ||= title
      continue
    }
    const gapAt = (i: number): Gap => (i === tokens.length - 1 ? 'line' : /[|,;]|\s{2,}/.test(parts[i]![2]!) ? 'space' : 'none')
    let depth = 0
    const spots = tokens.map((t) => {
      const found = holesIn(t, style, depth > 0)
      depth = Math.max(0, depth + (t.match(/\(/g)?.length ?? 0) - (t.match(/\)/g)?.length ?? 0))
      return found
    })
    const known = spots.filter((s) => s !== null).length
    let last = names.at(-1)?.midi ?? 72
    const notes = tokens.map((t) => {
      const found = notesIn(t, last)
      last = found?.at(-1) ?? last
      return found
    })
    const named = notes.filter((n) => n !== null).length
    // Linha de letra: quase nada nela é nota. A sílaba ao lado de cada furo é aceita, porque quatro números não caem ali por acaso.
    const mixed = known >= 4 && known >= tokens.length * 0.35
    if (Math.max(known, named) < tokens.length * 0.6 && !mixed) {
      heading ||= title
      continue
    }
    const isTab = known >= named || mixed
    const spread = <T, U>(list: (T[] | null)[], make: (x: T, gap: Gap) => U) => list.flatMap((found, i) => found?.map((x, k) => make(x, k === found.length - 1 ? gapAt(i) : 'none')) ?? [])
    if (isTab) tabs.push(...spread(spots, (s, gap) => ({ midi: midiOn(MODEL, s), tab: tab(s), gap })))
    else names.push(...spread(notes, (midi, gap) => ({ midi, gap })))
    // Um trecho ignorado no fim da linha não pode levar o fim da frase embora.
    const list = isTab ? tabs : names
    if (list.length) list.at(-1)!.gap = 'line'
    ignored.push(...tokens.filter((t, i) => (isTab ? spots[i] : notes[i]) === null && (!isTab || /\d/.test(t))))
  }
  const best = tabs.length >= names.length ? tabs : names
  const found = { midis: best.map((n) => n.midi), gaps: best.map((n) => n.gap), ignored, ...(heading ? { heading } : {}), ...(guitar ? { guitar } : {}) }
  return best === tabs ? { ...found, tabs: tabs.map((t) => t.tab), kind: 'tab' } : { ...found, kind: 'notes' }
}
