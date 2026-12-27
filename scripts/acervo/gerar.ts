/**
 * Monta o acervo tocável: lê livros antigos em ABC, o hinário aberto, os lieder do OpenScore e a seleção do PDMX,
 * confere cada melodia, transpõe para a gaita e só aceita o que cabe inteiro nos três instrumentos.
 * Uso: node scripts/acervo/gerar.ts pasta-das-fontes   (veja scripts/acervo/LEIA.md)
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fitOf } from '../../src/coach/reach.ts'
import { SONGS } from '../../src/content/songs.ts'
import { readAbc } from '../../src/import/abc.ts'
import { readMidi } from '../../src/import/midi.ts'
import { melodyOf, rankParts, toSong, type Part, type Tune } from '../../src/import/tune.ts'
import { PACK_STYLES, packNotes, SHARDS, shardOf, unpackNotes } from '../../src/library/pack.ts'
import { bestShift } from '../../src/music/arrange.ts'
import { buildHarp } from '../../src/music/harmonica.ts'
import { findKey } from '../../src/music/harmonize.ts'
import type { Instrument } from '../../src/music/instrument.ts'
import type { Song, SongNote, Style } from '../../src/music/song.ts'
import { plain } from '../../src/text.ts'

const FROM = process.argv[2]!
const OUT = new URL('../../public/acervo/', import.meta.url).pathname
const ALIAS = JSON.parse(readFileSync(new URL('./nomes.json', import.meta.url), 'utf8')) as Record<string, string>
const THREE: Instrument[] = [
  { id: 'gaita', harp: buildHarp('C') }, { id: 'flauta', system: 'german' }, { id: 'escaleta', keys: 32 },
] as Instrument[]

interface Raw {
  key: string
  title: string
  author: string
  origin: string
  style: Style
  tune: Tune
  part: Part
  rank: number
  bpm: number
}

const words = (s: string) => plain(s).replace(/[^a-z0-9]+/g, ' ').trim()
const why: Record<string, number> = {}
const drop = (reason: string) => { why[reason] = (why[reason] ?? 0) + 1 }

// ---- nomes ----

const SMALL = /^(a|an|and|as|at|by|da|de|do|e|for|from|in|la|le|of|on|or|over|the|to|with|du|des|und|der|die|das|o)$/i
const cased = (s: string) => {
  const letters = s.replace(/[^\p{L}]/gu, '')
  const up = s.replace(/[^\p{Lu}]/gu, '').length
  if (letters.length < 3 || up / letters.length < 0.6) return s[0]!.toUpperCase() + s.slice(1)
  return s.toLowerCase().split(' ').map((w, i) => (i && SMALL.test(w) ? w : w.replace(/^(["'“(¡¿]*)(\p{L})/u, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/^(["'“(]*)(Mc|O')(\p{L})/u, (_, a: string, b: string, c: string) => a + b + c.toUpperCase()))).join(' ')
}
const KIND: [RegExp, string][] = [
  [/slip jig/i, 'Slip jig'], [/double jig|\bjigs?\b/i, 'Jig'], [/\breels?\b/i, 'Reel'], [/hornpipe/i, 'Hornpipe'], [/strathspey/i, 'Strathspey'], [/waltz|valse|vals\b/i, 'Valsa'],
  [/polka/i, 'Polca'], [/march|quick ?step|two ?step/i, 'Marcha'], [/minuet|menuet/i, 'Minueto'], [/\bair\b|slow/i, 'Ária'], [/clog|walk.?around|essence/i, 'Dança'], [/country dance|playford/i, 'Contradança'],
]
const kindOf = (s: string) => KIND.find(([r]) => r.test(s))?.[1] ?? ''

function mojibake(s: string): string {
  if (!/[\u00c2-\u00df][\u0080-\u00bf]/.test(s)) return s
  const fixed = Buffer.from(s, 'latin1').toString('utf8')
  return fixed.includes('\ufffd') ? s : fixed
}
const NOISE = /\b(easy|piano|solo|duet|duo|trio|quartet|version|sheet music|arr(anged|angement|\.)?|for (violin|viola|cello|flute|trumpet|clarinet|recorder|guitar|alto|tenor|soprano|horn|sax\w*|piano|strings?|beginners?).*|satb|ssa|with fingering|lead sheet|transcri\w+|unedited|updated|excerpt|in [A-G]( flat| sharp|[#b♭♯])? ?(major|minor|maj|min)?)\b/gi

const TOOLS = 'violin|viola|cello|flute|piano|guitar|clarinet|recorder|trumpet|sax|horn|ukulele|organ|bass|strings?'
/** Nome colado sem espaços: separa quando dá para ler, e desiste quando não dá. */
function unglue(t: string): string {
  const the = t.replace(/^(.*\p{Ll})(The|Le|La)$/u, '$2 $1')
  if (/\s/.test(the)) return the
  const humps = the.match(/\p{Ll}\p{Lu}/gu)?.length ?? 0
  if (!humps || /^(Mac|Mc|O'|De|La|Le)\p{Lu}\p{Ll}+$/u.test(the)) return the
  return humps > 2 || /\d/.test(the) ? '' : the.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
}
/** Autor repetido no título, com iniciais ou nome inteiro, no começo ou no fim. */
function unsigned(t: string, author: string): string {
  const last = author.split(' ').at(-1)!
  if (last.length < 4 || author === 'Tradicional') return t
  const name = last.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const given = author.split(' ')[0]!.replace(/[^\p{L}]/gu, '') || '-'
  const first = author.split(' ').slice(0, -1).map((w) => `${w[0]}(?:\\.|${w.slice(1).replace(/[^\p{L}]/gu, '')})?`).join('\\s*')
  const cut = t.replace(new RegExp(`^(?:${first}\\s*|(?:\\p{Lu}\\.\\s*)+)?${name}(?:,?\\s*(?:\\p{Lu}\\.\\s*)+|\\s+${given})?\\s*(?:\\([\\d\\s–-]*\\))?\\s*[-–:,.]?\\s+(?!with|in |und|et |and|sett)(?=.*\\p{L}{3})`, 'iu'), '')
  return cut.replace(new RegExp(`(\\d|\\s[-–])\\s*(?:(?:\\p{Lu}\\.?\\s*)+)?(?:${first}\\s*)?${name}$`, 'iu'), (_, d: string) => (/\d/.test(d) ? d : ''))
}

/** Tira do título o que é do arquivo, e não da música. */
function clean(title: string, author: string): string {
  let t = mojibake(title).replace(/\\?[\r\n\t]+/g, ' ').replace(/\\['"`^~,]?|_|\{|\}/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  t = t.replace(/^(traditional|trad\.?)( music| \w+)? ?[-–:] ?/i, '')
  for (const name of [author, author.split(' ').at(-1)!]) {
    if (name.length < 4 || author === 'Tradicional') continue
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    t = t.replace(new RegExp(`^(\\w+\\.? ){0,2}${safe}('s)?\\s*[-–:,]\\s*`, 'i'), '').replace(new RegExp(`\\s*([-–,(]|\\bby\\b)\\s*(\\w+\\.? ){0,3}${safe}\\)?.*$`, 'i'), '')
  }
  t = t.replace(/\((?:[^)]*\b(?:arr|piano|easy|violin|flute|satb|version|solo|trad)[^)]*)\)/gi, '').replace(/\[[^\]]*\]/g, '')
  t = t.replace(/\((?:f[uü]r|for|pour|per|para)[^)]*\)/gi, '').replace(/^\d{1,3}[.)]? (?=\p{L})/u, '')
  t = t.replace(NOISE, '').replace(/\s*--+\s*/g, ' - ')
  t = t.replace(new RegExp(`\\([^)]*\\b(?:${TOOLS})\\b[^)]*\\)`, 'gi'), '').replace(new RegExp(`(?<=\\S.*\\s)(?:(?:${TOOLS})[\\s,&]*){2,}$`, 'i'), '').replace(/\(A=\d+\)|\(\d{4,8}\)/g, '')
  t = t.replace(/\.?\s*\b(?!Op|No|Nr|Hob|Anh|BWV)[A-Z][A-Za-z]{1,2}\d?\.\s?\d{2,3}[a-z]?\s*$/, '').replace(/[-\s]*\bv(er)?\.?\s?\d+(\.\d+)*\s*$/i, '').replace(/\s*\b(WIP|final|draft|r0c|F-AF-P.*)\s*$/i, '')
  t = t.replace(/[.,]?\s+a (reel|strathspey|jig|hornpipe)\s*$/i, '').replace(/\s[-–]\s*\.\s*/g, ' - ')
  t = unsigned(unglue(t.trim()), author)
  t = t.replace(/\s*[-–,(.]?\s*(slip jig|double jig|jig|reel|hornpipe|strathspey|waltz)\)?\.?\s*$/i, (m) => (/^\s*[-–,(]/.test(m) ? '' : m))
  t = t.replace(/^(\d+[.)]|no\.? ?\d+[.:)]?|[A-Z]?\d{2,})\s+/i, '').replace(/[.;,:]+\s*$/, '').replace(/\(\s*\)/g, '')
  t = t.replace(/^(.{3,}?),\s*(the|a|an|la|le|el|der|die|das|o|os|as)$/i, (_, a: string, b: string) => `${b[0]!.toUpperCase()}${b.slice(1).toLowerCase()} ${a}`)
  t = t.replace(/\s+/g, ' ').replace(/^[\s\-–,.:;*"]+|[\s\-–,:;*]+$/g, '').trim()
  if ((t.match(/"/g)?.length ?? 0) % 2) t = t.replace(/"/g, '')
  return t ? cased(t) : ''
}

const CAROL = /christmas|\bnoel|no[eë]l\b|carol|silent night|bethlehem|weihnacht|navidad|natal\b|manger|jingle|holy night|three kings|stille nacht|deck the hall|nativity|wassail|tannenbaum|first nowell|herald angels|adeste|yule|joy to the world/i
const CHILD = /nursery|twinkle|baa baa|humpty|little lamb|london bridge|fr[eè]re jacques|old mac ?donald|itsy|hickory|jack and jill|mulberry|pop goes|three blind mice|row,? row|muffin man|cirand|cantiga de roda|lullaby|wiegenlied|h[aä]nschen|entlein|kinderlied/i

const BRAZIL = new Set(['chiquinha gonzaga', 'ernesto nazareth', 'zequinha de abreu', 'antonio carlos gomes', 'carlos gomes', 'joaquim callado', 'anacleto de medeiros', 'alberto nepomuceno', 'alexandre levy', 'brasilio itibere da cunha', 'henrique alves de mesquita', 'noel rosa', 'sinho', 'jose mauricio nunes garcia', 'catulo da paixao cearense', 'francisco manuel da silva', 'marcelo tupinamba', 'eduardo souto', 'patapio silva', 'emilio wolff'])

// ---- fontes ----

interface Book { dir: string; name: string; year: number; style: Style; strict?: boolean }
const BOOKS: Book[] = [
  { dir: 'juntos/ryan-cole', name: "Ryan's Mammoth Collection", year: 1883, style: 'folk' },
  { dir: 'juntos/Kerr', name: "Kerr's Merry Melodies", year: 1880, style: 'celta' },
  { dir: 'juntos/Aird', name: "Aird's Airs", year: 1782, style: 'celta' },
  { dir: 'juntos/Hamilton', name: "Hamilton's Universal Tune-Book", year: 1844, style: 'folk' },
  { dir: 'juntos/EliasHowe', name: "The Musician's Companion, de Elias Howe", year: 1842, style: 'folk' },
  { dir: 'juntos/Gow', name: 'Coleção da família Gow', year: 1799, style: 'celta' },
  { dir: 'juntos/Playford_src', name: 'The Dancing Master, de John Playford', year: 1651, style: 'dancas' },
  { dir: 'avulsos/CaledonianMusicalRepository', name: 'Caledonian Musical Repository', year: 1806, style: 'celta' },
  { dir: 'avulsos/Chappell', name: "Chappell's One Hundred Scotch Melodies", year: 1860, style: 'celta' },
  { dir: 'avulsos/NorthumbrianMinstrelsy', name: 'Northumbrian Minstrelsy', year: 1882, style: 'folk' },
  { dir: 'avulsos/JeanWhite_100_Popular_HRJCD', name: "Jean White's 100 Popular Hornpipes", year: 1880, style: 'folk' },
  { dir: 'avulsos/WilliamChristie', name: 'Coleção de William Christie', year: 1820, style: 'celta' },
  { dir: 'avulsos/HibernianMuse', name: 'The Hibernian Muse', year: 1787, style: 'celta' },
  { dir: 'avulsos/Kohlers', name: "Köhler's Violin Repository", year: 1881, style: 'celta' },
  { dir: 'avulsos/Athole_X', name: 'The Athole Collection', year: 1884, style: 'celta' },
  // Do século 20: só entra quem tem autor conferido.
  { dir: 'avulsos/BostonCollection', name: 'The Boston Collection', year: 1910, style: 'folk', strict: true },
  { dir: 'avulsos/EverydaySongBook', name: 'The Everyday Song Book', year: 1916, style: 'folk', strict: true },
]

const composers = new Map<string, string>()
for (const line of readFileSync(join(FROM, 'abc/wd/compositores.tsv'), 'utf8').split('\n').slice(1)) {
  const [, label, born, died] = line.split('\t')
  const name = label?.split('"')[1]
  const [b, d] = [/"(\d{4})/.exec(born ?? '')?.[1], /"(\d{4})/.exec(died ?? '')?.[1]]
  if (name?.includes(' ') && d) composers.set(words(name), `${name} (${b ? `${b}–${d}` : `m. ${d}`})`)
}
const composerIn = (text: string) => {
  const w = words(text).split(' ')
  for (const size of [4, 3, 2]) for (let i = 0; i + size <= w.length; i++) {
    const hit = composers.get(w.slice(i, i + size).join(' '))
    if (hit) return hit
  }
  return ''
}

/** Seminimas por minuto confortáveis para cada dança: livros antigos não marcam andamento, ou marcam o de baile. */
function paceOf(kind: string, tune: Tune): number {
  if (tune.pulse) return kind === 'Slip jig' ? 140 : 132
  if (kind === 'Reel' || kind === 'Hornpipe' || kind === 'Dança') return 100
  if (kind === 'Strathspey') return 92
  if (kind === 'Valsa') return 116
  if (kind === 'Marcha' || kind === 'Polca') return 104
  return tune.beatsPerBar === 3 ? 100 : 96
}

function* books(): Generator<Raw> {
  for (const b of BOOKS) {
    const dir = join(FROM, 'abc', b.dir)
    if (!existsSync(dir)) { console.log('sem', b.dir); continue }
    for (const file of readdirSync(dir)) {
      const text = new TextDecoder(/coding:?\s*utf-8/i.test(readFileSync(join(dir, file), 'latin1').slice(0, 400)) ? 'utf-8' : 'latin1').decode(readFileSync(join(dir, file)))
      for (const block of text.split(/^(?=X:)/m)) {
        if (!/^X:/.test(block) || !/^T:/m.test(block)) continue
        // Enfeites entre sinais de mais têm letras que pareceriam notas.
        const source = block.replace(/\+[a-z<>().]+\+/gi, '').replace(/^%.*$/gm, '').replace(/\[r:[^\]]*\]/gi, '')
        const field = (f: string) => new RegExp(`^${f}:[ \\t]*(.*)$`, 'm').exec(source)?.[1]?.trim() ?? ''
        const about = `${field('R')} ${field('T')} ${field('Q')}`
        let tune: Tune
        try { tune = readAbc(source) } catch { drop('ABC ilegível'); continue }
        const named = composerIn(field('C'))
        if (b.strict && !named) { drop('autor não conferido'); continue }
        const kind = kindOf(about) || (tune.beatsPerBar === 3 && tune.pulse && b.style === 'celta' ? 'Jig' : '')
        const title = clean(field('T'), '')
        yield {
          key: `${b.dir}/${field('T')}/${field('X') || file}`, title, author: named || 'Tradicional', origin: `${kind ? `${kind}. ` : ''}${b.name}, ${b.year}`,
          style: CAROL.test(title) ? 'natal' : CHILD.test(title) && !/hornpipe/i.test(kind) ? 'infantil' : b.style, tune, part: tune.parts[0]!, rank: 0.4 + (b.strict ? 0.8 : 0), bpm: paceOf(kind, tune),
        }
      }
    }
  }
}

function* hymns(): Generator<Raw> {
  const text = readFileSync(join(FROM, 'abc/hinos/h.abc'), 'latin1')
  for (const block of text.split(/^(?=X:)/m)) {
    if (!/^X:/.test(block)) continue
    // Só interessa a música em domínio público; letra não entra no app.
    if (!/public domain/i.test(block)) { drop('hino sem domínio público'); continue }
    const music = [...block.matchAll(/^C:\s*(.*)$/gm)].map((m) => m[1]!).filter((l) => /music|tune|setting/i.test(l)).join(' ')
    if (/(19[6-9]\d|20\d\d)/.test(music.replace(/public domain.*$/i, ''))) { drop('hino recente'); continue }
    const source = block.replace(/\+[a-z<>().]+\+/gi, '').replace(/^%.*$/gm, '')
    let tune: Tune
    try { tune = readAbc(source) } catch { drop('ABC ilegível'); continue }
    const title = clean(/^T:\s*(.*)$/m.exec(block)?.[1] ?? '', '')
    yield { key: `hino/${title}`, title, author: composerIn(music) || 'Tradicional', origin: 'Hino. Open Hymnal', style: CAROL.test(title + block.slice(0, 1500)) ? 'natal' : 'hinos', tune, part: tune.parts[0]!, rank: 1.6, bpm: 88 }
  }
}

function* lieder(): Generator<Raw> {
  const list = JSON.parse(readFileSync(join(FROM, 'lieder/vozes.json'), 'utf8')) as { title: string; author: string; key: string; bpm: number; beatsPerBar: number; pulse?: number; notes: [number, number, number][] }[]
  for (const s of list) {
    const part = { name: 'Voz', notes: s.notes.map(([midi, start, beats]) => ({ midi, start, beats })) }
    const title = clean(s.title, '')
    yield {
      key: `lied/${s.key}`, title, author: s.author, origin: 'Canção de câmara. OpenScore Lieder', style: CAROL.test(title) ? 'natal' : 'classica',
      tune: { title, author: s.author, bpm: s.bpm, beatsPerBar: s.beatsPerBar, ...(s.pulse ? { pulse: s.pulse } : {}), parts: [part], chords: [] }, part, rank: 1.2, bpm: s.bpm,
    }
  }
}

interface Score { title: string; author: string; born: number | null; died: number | null; fame: number; views: number; programs: string; genres: string }
const LEAD = new Set([22, 40, 41, 52, 53, 54, 56, 64, 65, 68, 71, 72, 73, 74, 75, 79])
const crowd = (p: Part) => p.notes.length / Math.max(1, melodyOf(p.notes).length)

function* scores(): Generator<Raw> {
  const dir = join(FROM, 'pdmx/escolhidas2')
  const list = JSON.parse(readFileSync(join(dir, 'lista.json'), 'utf8')) as Record<string, Score>
  for (const [file, s] of Object.entries(list)) {
    let tune: Tune
    try {
      const b = readFileSync(join(dir, file))
      tune = readMidi(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)
    } catch { drop('MIDI ilegível'); continue }
    const programs = s.programs.split('-').map(Number)
    const lead = tune.parts.filter((p, i) => tune.parts.length === programs.length && LEAD.has(programs[i]!) && crowd(p) < 1.08)
    const part = rankParts(lead)[0] ?? rankParts(tune.parts)[0]
    if (!part) { drop('sem melodia'); continue }
    // Piano cheio só passa quando a voz de cima anda como melodia.
    const thick = crowd(part)
    if (thick > 1.12) {
      const top = melodyOf(part.notes)
      const leap = top.slice(1).reduce((n, x, i) => n + Math.abs(x.midi - top[i]!.midi), 0) / top.length
      const heights = top.map((n) => n.midi).toSorted((a, b) => a - b)
      if (thick > 2.6 || leap > 3.4 || heights[Math.floor(heights.length / 2)]! < 64 || heights[Math.floor(heights.length * 0.03)]! < 55) { drop('piano sem melodia clara'); continue }
    }
    const title = clean(s.title, s.author)
    const about = `${s.title} ${s.genres}`
    const kind = kindOf(s.title)
    const old = s.died !== null && s.died < 1700
    const folk = s.author === 'Tradicional'
    const scottish = ['William Marshall', 'Niel Gow', 'Nathaniel Gow', 'James Scott Skinner', "Turlough O'Carolan"].includes(s.author)
    yield {
      key: `pdmx/${basename(file, '.mid')}`, title,
      author: folk ? 'Tradicional' : `${s.author}${s.died ? ` (${s.born ? `${s.born}–${s.died}` : `m. ${s.died}`})` : ''}`,
      origin: `${kind ? `${kind}. ` : ''}Partitura aberta, PDMX`,
      style: CAROL.test(about) ? 'natal' : CHILD.test(about) ? 'infantil' : BRAZIL.has(words(s.author)) ? 'brasileira' : scottish || (folk && /^(Jig|Reel|Hornpipe|Strathspey|Slip jig|Polca)$/.test(kind)) || /celtic|irish|scottish/i.test(about) ? 'celta'
        : folk ? 'folk' : old ? 'dancas' : 'classica',
      tune, part, rank: Math.log10(s.views + 1) * 0.9 + Math.min(1.2, s.fame / 120) + (thick < 1.12 ? 0.3 : 0), bpm: tune.bpm,
    }
  }
}

// ---- conferência ----

/** Pausas de acompanhamento viram, no máximo, um compasso. Anda em compassos inteiros, então o tempo forte não muda. */
function squeeze(notes: SongNote[], per: number): SongNote[] {
  let cut = 0
  return notes.map((n, i) => {
    const before = notes[i - 1]
    if (before) cut += Math.max(0, Math.floor((n.start - before.start - before.beats) / per) - (n.start - before.start - before.beats >= 2 * per ? 0 : 1)) * per
    return { ...n, start: n.start - cut }
  })
}

function check(raw: Raw): Song | null {
  const { tune, part } = raw
  if (!raw.title || !/\p{L}{2}/u.test(raw.title) || raw.title.length > 90 || /[ÐÑØÙ].?[ÐÑØÙðøù]|\bcopy\b|untitled|sem t[ií]tulo|exercise|\bscales?\b|\btest\b|etude no|warm.?up|\barsch\b/i.test(raw.title)) return drop('título'), null
  // O arquivo diz um autor e o título diz outro: não dá para confiar em nenhum dos dois.
  const signed = raw.key.startsWith('pdmx/') && composerIn(raw.title)
  const surname = (s: string) => words(s.replace(/ \(.*$/, '')).split(' ').at(-1)!
  if (signed && !words(raw.author).includes(surname(signed))) return drop('autor em conflito'), null
  if (words(raw.title) === surname(raw.author)) return drop('título'), null
  const per = tune.beatsPerBar
  if (![2, 3, 4, 4.5, 6, 1.5].includes(per)) return drop('compasso raro'), null
  if ((tune.faults ?? 0) > 0.06) return drop('compassos não fecham'), null
  let song: Song
  try { song = toSong({ ...tune, title: raw.title, author: raw.author, bpm: raw.bpm }, part, { id: '', origin: raw.origin }) } catch { return drop('sem melodia'), null }
  const lost = 1 - song.notes.length / Math.max(1, new Set(part.notes.map((n) => n.start.toFixed(3))).size)
  if (lost > 0.06) return drop('ritmo fino demais'), null
  const notes = squeeze(song.notes, per)
  if (notes.length < 14 || notes.length > 420) return drop('tamanho'), null
  const end = notes.at(-1)!.start + notes.at(-1)!.beats
  const beats = Math.ceil(end / per - 0.01) * per
  if (notes.reduce((n, x) => n + x.beats, 0) / beats < 0.5) return drop('pausas demais'), null
  if (new Set(notes.map((n) => n.midi)).size < 4) return drop('poucas alturas'), null
  const heights = notes.map((n) => n.midi)
  if (Math.max(...heights) - Math.min(...heights) > 26) return drop('extensão'), null
  song = { ...song, notes, beats, style: raw.style, chords: [], bpm: Math.round(Math.min(168, Math.max(56, raw.bpm))) }
  // Escrita na posição mais confortável da gaita em Dó, como o resto do catálogo.
  const shift = bestShift(song, THREE[0]!)
  const moved = notes.map((n) => ({ ...n, midi: n.midi + shift }))
  if (moved.some((n) => n.midi < 60 || n.midi > 96)) return drop('não cabe na gaita'), null
  const key = findKey({ notes: moved })
  const { own: _, ...rest } = song
  return { ...rest, notes: moved, ...(key.root === 7 && !key.minor ? { cross: true } : {}) }
}

const steps = (notes: SongNote[], count: number) => notes.slice(1, count).map((n, i) => n.midi - notes[i]!.midi).join(',')
/** A mesma melodia em outro tom ou com enfeite no fim é a mesma música. */
const printOf = (s: Song) => steps(s.notes, 18)
/** Contorno pelos tempos fortes: pega versões com notas de passagem diferentes. */
function outline(s: Song): string {
  const beat = s.pulse ?? 1
  const at: number[] = []
  for (let t = 0; t < Math.min(s.beats, 16 * beat); t += beat) {
    const n = s.notes.findLast((x) => x.start <= t + 0.01 && x.start + x.beats > t + 0.01)
    at.push(n ? n.midi % 12 : -1)
  }
  const base = at.find((x) => x >= 0) ?? 0
  return at.map((x) => (x < 0 ? '.' : (x - base + 12) % 12)).join(',')
}

const famous = new Map<string, number>()
readFileSync(new URL('../../public/catalogo.tsv', import.meta.url), 'utf8').split('\n').forEach((l, i) => {
  const t = words(l.split('\t')[0]!)
  if (t && !famous.has(t)) famous.set(t, i)
})

const found: { raw: Raw; song: Song; rank: number }[] = []
let seen = 0
for (const raw of [...hymns(), ...lieder(), ...books(), ...scores()]) {
  seen++
  const song = check(raw)
  if (!song) continue
  const place = famous.get(words(raw.title))
  found.push({ raw, song, rank: raw.rank + (place === undefined ? 0 : 1.2 + 1.2 * (1 - place / 75000)) })
}
console.log(seen, 'lidas;', found.length, 'passaram na conferência;', why)

// Versões repetidas: fica a de título mais conhecido; aparecer em vários livros é sinal de fama.
found.sort((a, b) => b.rank - a.rank)
const prints = new Map<string, string>()
for (const s of SONGS) { prints.set(printOf(s), s.id); prints.set(outline(s), s.id) }
const byTitle = new Map<string, number>()
const kept: typeof found = []
const at = new Map<string, (typeof found)[number]>()
let twins = 0
for (const f of found) {
  const marks = [printOf(f.song), outline(f.song)]
  const twin = marks.find((m) => prints.has(m))
  if (twin) {
    twins++
    const first = at.get(prints.get(twin)!)
    if (first) first.rank += 0.25
    continue
  }
  const title = words(f.raw.title)
  const times = byTitle.get(title) ?? 0
  const generic = /^(menuett?o?|minuett?o?|pr[ée]lud\w*|walt?z\w*|valse|sonat\w+|marche?\w*|allemande|sarabande|gavotte?|gigue|courante|bourr[ée]e|adagio|andante|allegro|largo|lied|canon|air|aria|pavane?|galliard|ave maria|song|romance|serenade)\b/i.test(plain(f.raw.title))
  if (times >= (generic ? 6 : f.raw.author === 'Tradicional' ? 2 : 1)) { drop('título repetido'); continue }
  byTitle.set(title, times + 1)
  const id = `a${createHash('sha256').update(f.raw.key).digest('hex').slice(0, 8)}`
  if (at.has(id)) { drop('id repetido'); continue }
  f.song.id = id
  for (const m of marks) prints.set(m, id)
  at.set(id, f)
  kept.push(f)
}
kept.sort((a, b) => b.rank - a.rank)

const shards: Record<string, unknown>[] = Array.from({ length: SHARDS }, () => ({}))
const lines: string[] = []
const skills: string[] = []
const styles: Record<string, number> = {}
const levels = THREE.map(() => [0, 0, 0, 0, 0, 0])
for (const { song: s } of kept) {
  const notes = packNotes(s.notes)
  const song: Song = { ...s, notes: unpackNotes(notes) }
  const fits = THREE.map((i) => fitOf(song, i))
  if (fits.some((f) => f.arrangement.missing)) { drop('não cabe nos três'); continue }
  const alias = ALIAS[words(s.title)]
  const title = alias && words(alias) !== words(s.title) ? `${alias} (${s.title})` : s.title
  const row = [title, s.author, s.origin, PACK_STYLES.indexOf(s.style), s.bpm, s.beatsPerBar, s.pulse ?? 0, s.cross ? 1 : 0, s.beats, notes]
  shards[shardOf(s.id)]![s.id] = row
  fits.forEach((f, i) => { levels[i]![f.level]!++ })
  styles[s.style] = (styles[s.style] ?? 0) + 1
  const needs = fits.map((f) => f.needs.map((n) => {
    if (!skills.includes(n)) skills.push(n)
    return String.fromCharCode(97 + skills.indexOf(n))
  }).join(''))
  const opening = packNotes(song.notes.filter((n) => n.start < Math.max(6, 2 * s.beatsPerBar)).slice(0, 16))
  lines.push([s.id, title, s.author, s.origin, PACK_STYLES.indexOf(s.style), s.beatsPerBar, Math.ceil(s.beats / s.beatsPerBar - 0.01), fits.map((f) => f.level).join(''), ...needs, opening].join('\t'))
}
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
shards.forEach((s, i) => writeFileSync(join(OUT, `${i}.json`), JSON.stringify(s)))
writeFileSync(join(OUT, 'indice.tsv'), `${skills.join(' ')}\n${lines.join('\n')}\n`)
console.log(lines.length, 'músicas no acervo;', twins, 'repetidas;', styles, 'níveis', levels)
console.log(why)
