import type { Known } from '../library/known.ts'
import { plain } from '../text.ts'

/** O índice de músicas famosas, para reconhecer quem é o artista e quem é o título em "A - B". */
export interface Famous {
  find: (title: string, artist: string) => Known | null
  isArtist: (name: string) => boolean
}

const bare = (s: string) => plain(s).replace(/&/g, ' e ').replace(/\b(and|und|y|et)\b/g, ' e ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const titleKey = (s: string) => bare(s.replace(/\([^)]*\)/g, ' ') || s).replace(/^(the|a|an|o|os|as) /, '').replace(/ /g, '')
const artistWords = (s: string) => bare(s).split(' ').filter((w) => w && !/^(the|e|os|as|feat|ft)$/.test(w))
/** "Tom Jobim" e "Tom Jobim & Vinicius de Moraes", "Beatles" e "The Beatles". */
const samePeople = (a: string[], b: string[]) => a.length > 0 && b.length > 0 && (a.every((w) => b.includes(w)) || b.every((w) => a.includes(w)))

/** Cada linha do índice é título, artista, autor, ano e marcas. */
export function famousFrom(lines: string[]): Famous {
  const titles = new Map<string, string[]>()
  const artists = new Set<string>()
  for (const line of lines) {
    const [title = '', artist = ''] = line.split('\t')
    const key = titleKey(title)
    const list = titles.get(key)
    if (list) list.push(line)
    else titles.set(key, [line])
    if (artist) artists.add(artistWords(artist).join(' '))
  }
  return {
    isArtist: (name) => artists.has(artistWords(name).join(' ')),
    find: (title, artist) => {
      const who = artistWords(artist)
      const key = titleKey(title)
      if (!who.length || !key) return null
      for (const by of [1, 2]) {
        const line = titles.get(key)?.find((l) => samePeople(who, artistWords(l.split('\t')[by] ?? '')))
        if (!line) continue
        const [t = '', a = '', author, year, flags = ''] = line.split('\t')
        // Quem compôs continua no crédito: a gravação famosa do índice pode ser de outra pessoa.
        return { title: t, artist: by === 1 ? a : artist, ...(author ? { author } : {}), ...(year ? { year: Number(year) } : {}), ...(flags.includes('L') ? { free: true } : {}) }
      }
      return null
    },
  }
}

export const NOBODY: Famous = { find: () => null, isArtist: () => false }

const SMALL = /^(a|an|and|as|at|by|da|das|de|do|dos|e|em|for|from|in|la|le|na|no|o|of|on|or|os|the|to|um|uma|with|du|des|der|die|das|und)$/
/** Tudo em maiúsculas ou tudo em minúsculas não é jeito de escrever um título. */
function cased(s: string): string {
  if (/\p{Ll}/u.test(s) && /\p{Lu}/u.test(s)) return s
  return s.toLowerCase().split(' ').map((w, i) => (i && SMALL.test(w) ? w : w.replace(/^([^\p{L}]*)(\p{L})/u, (_, a: string, b: string) => a + b.toUpperCase()))).join(' ')
}

const JUNK = /[\s(\[]+(midi?|karaok[eê]|kar|tabs?|tablatura|harmonica|melody|melodia|partitura|sheet music|musicxml|ver(s[aã]o|sion)?\.? ?\d+|v\d+|c[oó]pia|copy)[\s)\]]*$/i
function tidy(raw: string): string {
  let s = raw
  try {
    if (/%[\da-f]{2}/i.test(s)) s = decodeURIComponent(s)
  } catch { /* um % solto no nome não é código */ }
  s = s.replace(/\p{Cc}/gu, ' ').replace(/_/g, ' ')
  if (!s.includes(' ')) s = s.replace(/\+/g, ' ').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
  // "01 - Help" e "01. Help" são o número da faixa; "7 Rings" é o título.
  s = s.replace(/^\s*(\d{1,3}\s*[.)-]\s*(?=\p{L})|0\d{1,2}\s+(?=\S))/u, '').replace(/\s*\(\d{1,3}\)\s*$/, '')
  for (let last = ''; last !== s;) {
    last = s
    s = s.replace(JUNK, '')
  }
  // Datas de nascimento e morte não são parte do nome.
  return s.replace(/\s*\((c\. ?|\d{4}\s*[-–—]|[-–—]\s*\d{4})[\d\s?-–—]*\)/g, '').replace(/\s+/g, ' ').trim()
}
const turned = (s: string) => s.replace(/^(.+), (the|a|an|o|os|as|le|la|les|der|die|das)$/i, '$2 $1')

const EMPTY = /^(untitled|unnamed|sem t[ií]tulo|sem nome|new|novo|song|m[uú]sica|track|faixa|staff|score|partitura|title|t[ií]tulo|midi|sequence|sequencia|conductor|tempo( track)?|composer|compositor|arranger|unknown|desconhecido|artista desconhecido|autor|author|download|downloads|documentos|documents|desktop|midis?|musicas|music|songs|abc|xml|musicxml|tabs?|img|image|scan|file|arquivo|part|parte|soft karaoke|words|lyrics|letra|melody|melodia|vocals?|voice|voz|lead|(grand |electric |acoustic |bright )?(piano|guitar|bass|organ)|violin|flute|flauta|drums|strings)[\s\-#.]*\d*$/i
const CODE = /^[\da-f-]{14,}$|^Qm\w{20,}$/i
/** Um nome que diz alguma coisa: não é "Track 1", nem "Piano", nem um código. */
const says = (s: string) => (s.match(/\p{L}/gu)?.length ?? 0) >= 2 && !EMPTY.test(s) && !CODE.test(s) && !/https?:|www\./i.test(s) && !/^(sequenced|arranged|copyright|created|transcribed|\(c\))\b/i.test(s)

export interface Named {
  title: string
  artist: string
  /** Quando é uma música do índice: o app sabe levar da página dela para cá. */
  known?: Known
}

/** Título e artista, juntando o que o arquivo diz por dentro, o nome dele e a pasta em que estava. */
export function nameFor(tune: { title: string; author: string; artist?: string | undefined }, path: string, famous: Famous = NOBODY, trustInside = true): Named {
  const folders = path.split('/').map((p) => p.trim()).filter(Boolean)
  const stem = (folders.pop() ?? '').replace(/\.[a-z\d]{2,8}$/i, '')
  const file = CODE.test(stem) ? '' : tidy(stem)
  const around = folders.slice(-2).toReversed().map((f) => tidy(f.replace(/\.zip$/i, ''))).filter(says)
  const inside = tidy(tune.title.replace(/\s*\n[\s\S]*$/, '')).slice(0, 160)
  const people = [tune.artist, tune.author].map((p) => tidy((p ?? '').replace(/\s*\n[\s\S]*$/, '').replace(/^(music|words and music|m[uú]sica|composed|composer|by|por|arr\.?|autor)( by| de| por)?\s*:?\s+/i, ''))).filter(says)
  const split = (s: string) => s.split(/\s+-+\s+|\s+[–—]\s+|(?<=\p{L}[!?)]?)[–—](?=\p{L})/u).map((p) => p.trim()).filter(Boolean).slice(0, 5)
  const pieces = split(file)
  const insides = split(inside)
  const known = (title: string, artist: string): Named | null => {
    const hit = famous.find(turned(title), turned(artist))
    return hit ? { title: hit.title, artist: hit.artist || turned(artist), known: hit } : null
  }

  const pairs: [title: string, artist: string][] = []
  for (const list of [pieces, insides]) {
    for (let i = list.length - 1; i >= 0; i--) for (let j = 0; j < list.length; j++) if (i !== j) pairs.push([list[i]!, list[j]!])
  }
  for (const title of [insides.at(-1), pieces.at(-1), pieces[0]]) if (title) for (const who of [...people, ...around, ...pieces]) pairs.push([title, who])
  for (const s of [file, inside]) {
    const by = / (?:by|por) /i.exec(s)
    if (by) pairs.push([s.slice(0, by.index), s.slice(by.index + by[0].length)])
    // "the beatles-help" e "asa-branca-luiz-gonzaga": sem espaços em volta, só o índice diz onde cortar.
    if (!/\s-\s/.test(s) && s.includes('-')) {
      const words = s.split('-')
      for (let i = 1; i < Math.min(words.length, 12); i++) {
        const [a, b] = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
        pairs.push([b, a], [a, b])
      }
    }
  }
  for (const [title, artist] of pairs) {
    const hit = known(title, artist)
    if (hit) return hit
  }

  const loose = (s: string) => cased(turned(!s.includes(' ') && s.split('-').length > 3 ? s.replace(/-/g, ' ') : s)).slice(0, 120)
  const folder = around.find((f) => famous.isArtist(turned(f))) ?? ''
  const person = people[0] ?? folder
  if (says(inside) && (trustInside || !says(file))) {
    // Por dentro também pode vir "Artista - Título".
    if (insides.length === 2 && !people.length && famous.isArtist(turned(insides[0]!))) return { title: loose(insides[1]!), artist: loose(insides[0]!) }
    return { title: loose(inside), artist: loose(person || (pieces.length > 1 && famous.isArtist(turned(pieces[0]!)) ? pieces[0]! : '')) }
  }
  if (pieces.length > 1 && says(pieces[0]!)) {
    const back = famous.isArtist(turned(pieces.at(-1)!)) && !famous.isArtist(turned(pieces[0]!))
    return { title: loose(back ? pieces[0]! : pieces.at(-1)!), artist: loose(back ? pieces.at(-1)! : pieces[0]!) }
  }
  return { title: says(file) ? loose(file) : says(inside) ? loose(inside) : loose(file) || stem.slice(0, 40) || 'Sem título', artist: loose(person) }
}
