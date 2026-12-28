/**
 * Monta o acervo tocável: lê livros antigos em ABC, o hinário aberto, os lieder do OpenScore e a seleção do PDMX,
 * confere cada melodia, transpõe para a gaita e só aceita o que cabe inteiro nos três instrumentos.
 * Uso: node scripts/acervo/gerar.ts pasta-das-fontes [acervo-anterior] [saida]   (veja scripts/acervo/LEIA.md)
 * As músicas do acervo anterior continuam com o mesmo id: favoritas e recordes apontam para eles.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { fitOf } from '../../src/coach/reach.ts'
import { SONGS } from '../../src/content/songs.ts'
import { readAbc } from '../../src/import/abc.ts'
import { readMidi } from '../../src/import/midi.ts'
import { melodyOf, rankParts, type Part, type Tune } from '../../src/import/tune.ts'
import { otherNames } from '../../src/library/match.ts'
import { PACK_STYLES, packNotes, SHARDS, shardOf, unpackNotes } from '../../src/library/pack.ts'
import type { Song, SongNote, Style } from '../../src/music/song.ts'
import { plain } from '../../src/text.ts'
import { check as judge, THREE, type Raw } from './conferir.ts'

const FROM = process.argv[2]!
const PUBLIC = new URL('../../public/acervo/', import.meta.url).pathname
const OUT = process.argv[4] ?? PUBLIC
const ALIAS = JSON.parse(readFileSync(new URL('./nomes.json', import.meta.url), 'utf8')) as Record<string, string>
/** Nomes corrigidos à mão, pelo id: o arquivo de origem dizia "NSF Nessun dorma". Com o autor quando ele também estava errado. */
const RENAMED = JSON.parse(readFileSync(new URL('./titulos.json', import.meta.url), 'utf8')) as Record<string, string | [title: string, author: string]>
const BEFORE = process.argv[3] ?? PUBLIC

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
const NOISE = /\b(easy|piano|solo|duet|duo|trio|quartet|version|sheet music|arr(anged|angement|\.)?|for (violin|viola|cello|flute|trumpet|clarinet|recorder|guitar|alto|tenor|soprano|horn|sax\w*|piano|strings?|beginners?).*|satb|ssa|with fingering|lead sheet|transcri\w+|unedited|updated|excerpt)\b/gi
/** Tom no fim do nome. À parte porque "Away in a Manger" não está em Lá. */
const IN_KEY = /\s[-–,(]*\bin [A-G]([- ][Ff]lat\b|[- ][Ss]harp\b|[#b♭♯]| ?(?:[Mm]ajor|[Mm]inor|maj|min)\b)*\)?(?=\s*$|\s*[-–,(](?!\p{L}))/gu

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

/** Nome de forma, que muitas peças têm: sozinho não diz qual é. */
const GENERIC = /^(menuett?o?|minuett?o?|pr[ée]lud\w*|walt?z\w*|valse|sonat\w+|marche?\w*|allemande|sarabande|gavotte?|gigue|courante|bourr[ée]e|adagio|andante|allegro|largo|lied|canon|air|aria|pavane?|galliard|ave maria|song|romance|serenade)\b(?! \p{L}{3})/iu

/** Tira do título o que é do arquivo, e não da música. */
function clean(title: string, author: string): string {
  let t = mojibake(title).replace(/\\?[\r\n\t]+/g, ' ').replace(/\\['"`^~,]?|_|\{|\}/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  t = t.replace(/[.,]?\s*professional prod\w*( full)? score|\s*\(vocal score\)|\s*\(?under arbeid\)?|'{2,}\s*$/gi, '').replace(/^turlough (o'?)?carolan'?s?\s*[-–:]?\s*/i, '')
  t = t.replace(/^(traditional|trad\.?)( music| \w+)? ?[-–:] ?/i, '')
  for (const name of [author, author.split(' ').at(-1)!]) {
    if (name.length < 4 || author === 'Tradicional') continue
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    t = t.replace(new RegExp(`^(\\w+\\.? ){0,2}${safe}('s)?\\s*[-–:,]\\s*`, 'i'), '').replace(new RegExp(`\\s*([-–,(]|\\bby\\b)\\s*(\\w+\\.? ){0,3}${safe}\\)?.*$`, 'i'), '')
  }
  t = t.replace(/\((?:[^)]*\b(?:arr|piano|easy|violin|flute|satb|version|solo|trad)[^)]*)\)/gi, '').replace(/\[[^\]]*\]/g, '')
  t = t.replace(/\((?:f[uü]r|for|pour|per|para)[^)]*\)/gi, '').replace(/^\d{1,3}[.)]? (?=\p{L})/u, '')
  t = t.replace(NOISE, '').replace(/\(A ?= ?\d+ ?Hz\)|\(real audio\)|\s*-\s*harpsichord sound/gi, '')
  // "Minuet in G" fica inteiro: sem o tom, seria só "Minuet".
  const bare = t.replace(IN_KEY, '')
  if (!GENERIC.test(plain(bare).trim())) t = bare
  t = t.replace(/\s*--+\s*/g, ' - ')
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

const CAROL = /christmas|\bnoel|no[eë]l\b|\bcarols?\b|silent night|bethlehem|weihnacht|christkind|kindelein|navidad|natal\b|manger|jingle|holy night|three kings|stille nacht|deck the hall|nativity|wassail|tannenbaum|first nowell|herald angels|adeste|yule|joy to the world/i
const CHILD = /\bnursery\b|twinkle|baa,? baa|humpty|little lamb|london bridge(?! horn)|fr[eè]re jacques|old mac ?donald|itsy|hickory|jack and jill|mulberry bush|pop goes|three blind mice|row,? row|muffin man|cirand|cantiga de roda|lullaby|wiegenlied|h[aä]nschen|entlein|kinderlied|hush,? little baby|oranges and lemons|aiken drum|ring a ring|old king cole|polly put the kettle|grand old duke|skip to my lou|this old man|farmer in the dell|rock-a-bye|pont d.avignon|au clair de la lune|alouette|meunier,? tu dors|schlaf,? kindlein|kommt ein vogel|bruder jakob|wheels on the bus|if you.re happy|lavender.?s blue|billy boy|arroz con leche|ninna nanna|duerme|coucou|savez-vous planter/i
const SPIRIT = /swing low|nobody knows the trouble|motherless child|joshua (fit|fought)|steal away|\bdeep river\b|were you there|wade in the water|balm in gilead|go down,? moses|feel the spirit|ezekiel saw|my lord,? what a mo|roll,? jordan|little david|great day|i got shoes|old.time religion|saints go marching|down by the riverside|rock.a.my soul|kum ?ba ?ya|every time i feel|this little light|do lord|standing in the need|michael,? row/i
const RAGTIME = new Set(['scott joplin', 'james scott', 'tom turpin', 'jelly roll morton', 'george botsford', 'kerry mills', 'henry lodge', 'charles leslie johnson', 'louis chauvin', 'euday l bowman', 'scott hayden', 'hughie cannon', 'percy wenrich', 'james reese europe'])

const BRAZIL = new Set(['chiquinha gonzaga', 'joaquim antonio da silva callado', 'ernesto nazareth', 'zequinha de abreu', 'antonio carlos gomes', 'carlos gomes', 'joaquim callado', 'anacleto de medeiros', 'alberto nepomuceno', 'alexandre levy', 'brasilio itibere da cunha', 'henrique alves de mesquita', 'noel rosa', 'sinho', 'jose mauricio nunes garcia', 'catulo da paixao cearense', 'francisco manuel da silva', 'marcelo tupinamba', 'eduardo souto', 'patapio silva', 'emilio wolff'])

/** O estilo pelo que o arquivo diz e por quem compôs; o que não se encaixa fica com o da fonte. */
const styleOf = (about: string, author: string, rest: Style): Style => {
  const who = words(author.replace(/ \(.*$/, ''))
  if (BRAZIL.has(who)) return 'brasileira'
  if (CAROL.test(about)) return 'natal'
  if (RAGTIME.has(who) || (author === 'Tradicional' ? SPIRIT : /\brag(time)?\b|\bblues\b|cake.?walk/i).test(about)) return 'blues'
  return (author === 'Tradicional' ? CHILD : /lullaby|wiegenlied|kinderlied|nursery/i).test(about) && !/hornpipe/i.test(about) ? 'infantil' : rest
}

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
const links = new Map<string, number>()
for (const line of readFileSync(join(FROM, 'abc/wd/compositores.tsv'), 'utf8').split('\n').slice(1)) {
  const [, label, born, died, fame] = line.split('\t')
  const name = label?.split('"')[1]
  const [b, d] = [/"(\d{4})/.exec(born ?? '')?.[1], /"(\d{4})/.exec(died ?? '')?.[1]]
  // Homônimos: fica o mais conhecido.
  if (!name?.includes(' ') || !d || (links.get(words(name)) ?? -1) >= Number(fame)) continue
  links.set(words(name), Number(fame))
  composers.set(words(name), `${name} (${b ? `${b}–${d}` : `m. ${d}`})`)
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
          style: styleOf(`${title} ${kind}`, named || 'Tradicional', b.style), tune, part: tune.parts[0]!, rank: 0.4 + (b.strict ? 0.8 : 0), bpm: paceOf(kind, tune),
        }
      }
    }
  }
}

/** "'Assurance' Phoebe P. Knapp, 1873": o nome que vem entre o da melodia e o ano. */
const hymnAuthor = (tune: string) => /(?:'\s+|\bby )((?:\p{Lu}[\p{L}.]*\s+)+(?:(?:von|de|van)\s+)?\p{Lu}\p{L}+)(?:, \d{4}|\s*\(\d{4})/u.exec(tune)?.[1] ?? ''
/** "William H. Monk" é William Henry Monk, com as datas de quem já está na lista. */
const fullName = (name: string) => {
  const w = words(name).split(' ')
  const hits = [...composers].filter(([k]) => { const c = k.split(' '); return c[0] === w[0] && c.at(-1) === w.at(-1) && w.slice(1, -1).every((x, i) => c.slice(1 + i, -1).some((y) => y[0] === x[0])) })
  const names = new Set(hits.map(([, full]) => full))
  return w.length > 1 && names.size === 1 ? [...names][0]! : name
}

function* hymns(): Generator<Raw> {
  const text = readFileSync(join(FROM, 'abc/hinos/h.abc'), 'latin1')
  for (const block of text.split(/^(?=X:)/m)) {
    if (!/^X:/.test(block)) continue
    // Só interessa a música em domínio público; letra não entra no app.
    if (!/public domain/i.test(block)) { drop('hino sem domínio público'); continue }
    const music = [...block.matchAll(/^C:\s*(.*)$/gm)].map((m) => m[1]!).filter((l) => /music|tune|setting/i.test(l)).join(' ')
    // A harmonização ("Setting") não entra: o autor que vale é o da melodia.
    const tuneBy = music.replace(/^.*?Music(?: and Setting)?:/, '').replace(/Setting:.*$/, '').replace(/`/g, "'")
    if (/(19[6-9]\d|20\d\d)/.test(music.replace(/public domain.*$/i, ''))) { drop('hino recente'); continue }
    const source = block.replace(/\+[a-z<>().]+\+/gi, '').replace(/^%.*$/gm, '')
    let tune: Tune
    try { tune = readAbc(source) } catch { drop('ABC ilegível'); continue }
    const title = clean(/^T:\s*(.*)$/m.exec(block)?.[1] ?? '', '')
    yield { key: `hino/${title}`, title, author: composerIn(tuneBy) || fullName(hymnAuthor(tuneBy)) || 'Tradicional', origin: 'Hino. Open Hymnal', style: CAROL.test(title + block.slice(0, 1500)) && !/risen|easter/i.test(title) ? 'natal' : 'hinos', tune, part: tune.parts[0]!, rank: 1.6, bpm: 88 }
  }
}

function* lieder(): Generator<Raw> {
  const list = JSON.parse(readFileSync(join(FROM, 'lieder/vozes.json'), 'utf8')) as { title: string; author: string; key: string; bpm: number; beatsPerBar: number; pulse?: number; notes: [number, number, number][] }[]
  for (const s of list) {
    const part = { name: 'Voz', notes: s.notes.map(([midi, start, beats]) => ({ midi, start, beats })) }
    const title = clean(s.title, '')
    yield {
      key: `lied/${s.key}`, title, author: s.author, origin: 'Canção de câmara. OpenScore Lieder', style: styleOf(title, s.author, 'classica'), cut: true,
      tune: { title, author: s.author, bpm: s.bpm, beatsPerBar: s.beatsPerBar, ...(s.pulse ? { pulse: s.pulse } : {}), parts: [part], chords: [] }, part, rank: 1.2, bpm: s.bpm,
    }
  }
}

interface Score { title: string; author: string; born: number | null; died: number | null; fame: number; views: number; programs: string; genres: string; wanted?: true }
const LEAD = new Set([22, 40, 41, 52, 53, 54, 56, 64, 65, 68, 71, 72, 73, 74, 75, 79])
const crowd = (p: Part) => p.notes.length / Math.max(1, melodyOf(p.notes).length)

const midiAt = (file: string): Tune => {
  const b = readFileSync(file)
  return readMidi(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)
}
/** Piano cheio só passa quando a voz de cima anda como melodia. */
function sings(part: Part): boolean {
  const thick = crowd(part)
  if (thick <= 1.12) return true
  const top = melodyOf(part.notes)
  const leap = top.slice(1).reduce((n, x, i) => n + Math.abs(x.midi - top[i]!.midi), 0) / top.length
  const heights = top.map((n) => n.midi).toSorted((a, b) => a - b)
  return thick <= 2.6 && leap <= 3.4 && heights[Math.floor(heights.length / 2)]! >= 64 && heights[Math.floor(heights.length * 0.03)]! >= 55
}

function* scores(): Generator<Raw> {
  const dir = join(FROM, 'pdmx/escolhidas2')
  const list = JSON.parse(readFileSync(join(dir, 'lista.json'), 'utf8')) as Record<string, Score>
  for (const [file, s] of Object.entries(list)) {
    if (s.wanted) continue
    let tune: Tune
    try { tune = midiAt(join(dir, file)) } catch { drop('MIDI ilegível'); continue }
    const programs = s.programs.split('-').map(Number)
    const lead = tune.parts.filter((p, i) => tune.parts.length === programs.length && LEAD.has(programs[i]!) && crowd(p) < 1.08)
    const part = rankParts(lead)[0] ?? rankParts(tune.parts)[0]
    if (!part) { drop('sem melodia'); continue }
    if (!sings(part)) { drop('piano sem melodia clara'); continue }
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
      style: styleOf(about, s.author, scottish || (folk && /^(Jig|Reel|Hornpipe|Strathspey|Slip jig|Polca)$/.test(kind)) || /celtic|irish|scottish/i.test(about) ? 'celta' : folk ? 'folk' : old ? 'dancas' : 'classica'),
      tune, part, rank: Math.log10(s.views + 1) * 0.9 + Math.min(1.2, s.fame / 120) + (crowd(part) < 1.12 ? 0.3 : 0), bpm: tune.bpm, cut: !folk,
    }
  }
}

interface Edition { license: string; title: string; opus: string; code: string; composer: string; instrument: string; style: string; source: string; date: string; editor: string }
/** CC BY pede o nome de quem fez a edição e o aviso de que ela foi mudada. */
const creditOf = (e: Edition) => (e.license === 'CC0-1.0' ? 'Mutopia Project' : `Mutopia Project, edição de ${e.editor || 'autor anônimo'} (CC BY 4.0), adaptada`)

function* mutopia(): Generator<Raw> {
  const dir = join(FROM, 'mutopia')
  if (!existsSync(dir)) { console.log('sem mutopia'); return }
  for (const [place, e] of Object.entries(JSON.parse(readFileSync(join(dir, 'lista.json'), 'utf8')) as Record<string, Edition>)) {
    if (e.style === 'Technique' || /by ear|audio transcription/i.test(e.source)) { drop('sem fonte impressa'); continue }
    const folk = /^(Traditional|Anonymous)$/.test(e.code)
    const author = folk ? 'Tradicional' : composerIn(e.composer) || composerIn(e.composer.replace(/(\S+), (.+)/, '$2 $1'))
    if (!author) { drop('autor não conferido'); continue }
    let tune: Tune
    try { tune = midiAt(join(dir, `${place.replaceAll('/', '__')}.mid`)) } catch { drop('MIDI ilegível'); continue }
    const part = rankParts(tune.parts)[0]
    if (!part) { drop('sem melodia'); continue }
    if (!sings(part)) { drop('piano sem melodia clara'); continue }
    const dance = /^Traditioner af Swenska Folk-Dansar, (\d)\w* part, nr (\d+)/.exec(e.title)
    const named = clean(e.title.replace(/\s*\((hymn ?tune|polish christmas carol)\)/i, ''), author)
    // "Andante" ou "Sonata" sozinhos não dizem qual é: o número da obra vai junto.
    const title = dance ? `Dança sueca nº ${dance[2]}, ${dance[1]}ª parte (Traditioner af Swenska Folk-Dansar)` : e.opus && GENERIC.test(plain(named)) && !named.includes(e.opus) ? `${named}, ${e.opus}` : named
    const old = Number(/(\d{4})\)?\D*$/.exec(author)?.[1] ?? 9999) < 1700
    const japan = /Nihon zokkyokushu/i.test(e.source)
    yield {
      key: `mutopia/${place}`, title, author, origin: `${japan ? 'Canção japonesa. ' : dance ? 'Dança sueca de 1814. ' : ''}${creditOf(e)}`,
      style: styleOf(`${title} ${e.title}`, author.replace(/ \(.*$/, ''), e.style === 'Hymn' ? 'hinos' : folk ? 'folk' : old ? 'dancas' : 'classica'),
      tune, part, rank: 1.3 + (crowd(part) < 1.12 ? 0.3 : 0), bpm: tune.bpm, cut: !folk,
    }
  }
}

interface Shared { license: string; author?: string; about: string; artist: string; year?: number; tune?: string; file: string; wanted?: true }
const sharedBy = (e: Shared) => `Wikimedia Commons${/^CC BY/.test(e.license) ? ` (${e.license}, adaptada)` : ''}`

const commonsList = () => JSON.parse(readFileSync(join(FROM, 'commons/lista.json'), 'utf8')) as Record<string, Shared>

function* commons(): Generator<Raw> {
  const dir = join(FROM, 'commons')
  if (!existsSync(join(dir, 'lista.json'))) { if (isMainThread) console.log('sem commons'); return }
  for (const [file, e] of Object.entries(commonsList())) {
    if (e.wanted || !e.author) continue
    let tune: Tune
    try { tune = midiAt(join(dir, e.file)) } catch { drop('MIDI ilegível'); continue }
    // Corais em pauta de quatro vozes: a primeira parte é a voz de cima, que canta a melodia.
    const part = rankParts(tune.parts)[0]
    if (!part) { drop('sem melodia'); continue }
    if (!sings(part)) { drop('piano sem melodia clara'); continue }
    const bellman = /Fredmans (epistlar|sånger)[^\d]*(\d+)/i.exec(e.about)
    const title = bellman ? `Fredmans ${bellman[1] === 'epistlar' ? 'epistel' : 'sång'} nº ${bellman[2]}` : clean(file.replace(/\.midi?$/i, '').replace(/\s*\([^)]*\)/g, '').replace(/^\d \d+ /, ''), e.author)
    const church = /Gotteslob|Gesangbuch|hymn|Kirchenlied|church|psalm|chor[ae]l|Wallfahrt/i.test(e.about)
    yield {
      key: `commons/${file}`, title, author: e.author, origin: `${church ? 'Hino. ' : ''}${sharedBy(e)}${e.year ? `, melodia de ${e.year}` : ''}`,
      style: styleOf(`${title} ${e.about}`, e.author.replace(/ \(.*$/, ''), church ? 'hinos' : 'folk'), tune, part, rank: 1.1, bpm: tune.bpm,
    }
  }
}

/** Brasileiras transcritas à mão de livros antigos, em brasileiras.abc. A chave é o livro e a página: o título pode mudar sem mudar o id. */
function* brazil(): Generator<Raw> {
  for (const block of readFileSync(new URL('./brasileiras.abc', import.meta.url), 'utf8').split(/^(?=X:)/m)) {
    if (!/^X:/.test(block)) continue
    const field = (f: string) => new RegExp(`^${f}:[ \\t]*(.*)$`, 'm').exec(block)?.[1]?.trim() ?? ''
    const tune = readAbc(block)
    // Sem andamento impresso, vale o de cantar com calma.
    const pace = tune.pulse ? 104 : tune.beatsPerBar === 3 ? 96 : tune.beatsPerBar === 4 ? 88 : 80
    yield {
      key: `brasil/${field('S')}`, title: field('T'), author: field('C') || 'Tradicional', origin: field('N'), style: 'brasileira',
      tune, part: tune.parts[0]!, rank: 3, bpm: field('Q') ? tune.bpm : pace, wanted: true,
    }
  }
}

/** As mais procuradas, escolhidas uma a uma em procuradas.tsv: parte, compassos e nome já conferidos. */
function* wanted(): Generator<Raw> {
  const editions = existsSync(join(FROM, 'mutopia')) ? JSON.parse(readFileSync(join(FROM, 'mutopia/lista.json'), 'utf8')) as Record<string, Edition> : {}
  for (const line of readFileSync(new URL('./procuradas.tsv', import.meta.url), 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue
    const [path, part, bars, floor, title, author, style, credit] = line.split('\t') as [string, string, string, string, string, string, Style, string?]
    const [from, place] = [path.split('/')[0]!, path.slice(path.indexOf('/') + 1)]
    const shared = from === 'commons' ? commonsList()[place] : undefined
    const file = from === 'mid' ? join(FROM, 'pdmx/escolhidas2', basename(path))   : shared ? join(FROM, 'commons', shared.file) : join(FROM, from, `${place.replaceAll('/', '__').replace(/\.mid$/, '')}.mid`)
    let tune: Tune
    try { tune = midiAt(file) } catch { drop('MIDI ilegível'); console.log('sem arquivo', path); continue }
    yield {
      key: from === 'mid' ? `pdmx/${basename(path, '.mid')}` : path, title, author, style, tune, part: tune.parts[Number(part)]!, rank: 4, bpm: tune.bpm, wanted: true,
      origin: credit || (from === 'mid' ? 'Partitura aberta, PDMX' : shared ? sharedBy(shared) : creditOf(editions[place]!)),
      ...(bars === 'corte' ? { cut: true } : bars ? { bars: bars.split('-').map(Number) as [number, number] } : {}), ...(floor ? { floor: Number(floor) } : {}),
    }
  }
}

// ---- conferência ----

function check(raw: Raw): Song | null {
  if (!raw.title || !/\p{L}{2}/u.test(raw.title) || raw.title.length > 90 || /[ÐÑØÙ].?[ÐÑØÙðøù]|\bcopy\b|untitled|sem t[ií]tulo|exercise|\bscales?\b|\btest\b|etude no|warm.?up|\barsch\b/i.test(raw.title)) return drop('título'), null
  // O arquivo diz um autor e o título diz outro: não dá para confiar em nenhum dos dois.
  const signed = raw.key.startsWith('pdmx/') && !raw.wanted && composerIn(raw.title)
  const surname = (s: string) => words(s.replace(/ \(.*$/, '')).split(' ').at(-1)!
  if (signed && !words(raw.author).includes(surname(signed))) return drop('autor em conflito'), null
  if (words(raw.title) === surname(raw.author)) return drop('título'), null
  const done = judge(raw)
  if ('reason' in done) {
    if (raw.wanted) console.log('procurada fora:', raw.title, done.reason)
    return drop(done.reason), null
  }
  return done.part ? { ...done.song, origin: `Trecho. ${raw.origin}` } : done.song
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

// O acervo anterior: linha do índice e melodia de cada id.
const before = new Map<string, { line: string[]; row: unknown[] }>()
if (existsSync(join(BEFORE, 'indice.tsv'))) {
  const rows = Object.assign({}, ...Array.from({ length: SHARDS }, (_, i) => JSON.parse(readFileSync(join(BEFORE, `${i}.json`), 'utf8')) as object)) as Record<string, unknown[]>
  for (const l of readFileSync(join(BEFORE, 'indice.tsv'), 'utf8').split('\n').slice(1).filter(Boolean)) { const line = l.split('\t'); before.set(line[0]!, { line, row: rows[line[0]!]! }) }
}

/** O que sobra de cada arquivo depois da conferência; as notas originais ficam para trás. */
interface Found { raw: Pick<Raw, 'key' | 'title' | 'author' | 'style' | 'wanted'>; song: Song; rank: number; old: boolean; notes: string; levels: number[]; needs: string[][]; at: number }
interface Batch { found: Found[]; seen: number; why: Record<string, number> }

/** Cada processo lê tudo e confere uma fatia: a conferência é a parte demorada. */
function gather(slice: number, slices: number): Batch {
  const out: Found[] = []
  let seen = 0
  for (const source of [wanted, brazil, hymns, lieder, books, scores, mutopia, commons]) for (const raw of source()) {
    if (seen++ % slices !== slice) continue
    const id = `a${createHash('sha256').update(raw.key).digest('hex').slice(0, 8)}`
    const song = check(raw)
    if (!song) continue
    if (!before.has(id) && !raw.wanted) {
      // Parte de um instrumento só, tirada de obra grande: quase nunca é a melodia que se conhece.
      if (/Ã|Ä[A-Z]|ë¼/.test(raw.title)) { drop('título'); continue }
      if (/\b(violin|viola|cello|trombone|horn|tuba|bassoon|oboe|clarinet|trumpet|flute|alto|tenor|bass) ?(part|[1-4]|I{1,3}|IV)\b|brass|timpani|\bparts?\b$|\bduett\b/i.test(raw.title)) { drop('parte solta'); continue }
      if (song.origin.startsWith('Trecho.') && song.beats / song.beatsPerBar < 15.9) { drop('trecho curto'); continue }
    }
    const name = RENAMED[id]
    if (name === '') { drop('conferida e recusada'); continue }
    if (name) { [raw.title, raw.author] = typeof name === 'string' ? [name, raw.author] : name; song.title = raw.title; song.author = raw.author }
    // Os níveis são da melodia como o app vai ler, depois de compactada.
    const notes = packNotes(song.notes)
    const fits = THREE.map((i) => fitOf({ ...song, notes: unpackNotes(notes) }, i))
    if (fits.some((f) => f.arrangement.missing)) { drop('não cabe nos três'); continue }
    // As fontes discordam no ano de alguns autores: vale um só para todas.
    raw.author = song.author = composers.get(words(raw.author.replace(/ \(.*$/, ''))) ?? raw.author
    const place = famous.get(words(raw.title))
    const { key, title, author, style, wanted: chosen } = raw
    out.push({ raw: { key, title, author, style, ...(chosen ? { wanted: true } : {}) }, song: { ...song, id }, rank: raw.rank + (place === undefined ? 0 : 1.2 + 1.2 * (1 - place / 75000)), old: before.has(id), notes, levels: fits.map((f) => f.level), needs: fits.map((f) => f.needs), at: seen })
  }
  return { found: out, seen, why }
}
if (!isMainThread) {
  const { slice, slices } = workerData as { slice: number; slices: number }
  parentPort!.postMessage(gather(slice, slices))
  process.exit()
}
const slices = Math.max(1, Math.min(12, availableParallelism() - 2))
const batches = await Promise.all(Array.from({ length: slices }, (_, slice) => new Promise<Batch>((ok, fail) => {
  new Worker(new URL(import.meta.url), { workerData: { slice, slices }, argv: process.argv.slice(2) }).once('message', ok).once('error', fail)
})))
// A mesma chave duas vezes (dois hinos com o mesmo nome no livro): fica a melodia que já estava, ou a primeira.
const same = (f: Found) => Number(before.get(f.song.id)?.row[9] === f.notes)
const found = [...batches.flatMap((b) => b.found).toSorted((a, b) => same(b) - same(a) || b.rank - a.rank || a.at - b.at).reduce((all, f) => (all.has(f.song.id) ? all : all.set(f.song.id, f)), new Map<string, Found>()).values()]
// Contas feitas ao ler (sem melodia, sem autor) se repetem em cada processo; as da conferência se somam.
for (const k of new Set(batches.flatMap((b) => Object.keys(b.why)))) {
  const each = batches.map((b) => b.why[k] ?? 0)
  why[k] = each.every((n) => n === each[0]) ? each[0]! : each.reduce((a, b) => a + b, 0)
}
console.log(batches[0]!.seen, 'lidas;', found.length, 'passaram na conferência;', why)

// Versões repetidas: fica a que já estava no acervo e, entre as novas, a de título mais conhecido. Aparecer em vários livros é sinal de fama.
found.sort((a, b) => Number(b.old) - Number(a.old) || Number(b.raw.wanted ?? 0) - Number(a.raw.wanted ?? 0) || b.rank - a.rank)
const prints = new Map<string, string>()
for (const s of SONGS) { prints.set(printOf(s), s.id); prints.set(outline(s), s.id) }
const byTitle = new Map<string, number>()
/** O contorno igual às vezes é coincidência: entre as escolhidas à mão, só vale com o mesmo autor ou uma palavra em comum no nome. */
const related = (a: Found, b?: Found) => !b || (a.raw.author === b.raw.author && a.raw.author !== 'Tradicional') || words(a.raw.title).split(' ').some((w) => w.length > 3 && ` ${words(b.raw.title)} `.includes(` ${w} `))
/** Começo quase todo na mesma nota, como nos cocos: não identifica a música. */
const droning = (print: string) => new Set(print.split(',')).size < 3
/** Nome que o arquivo trazia, para quem procurar por ele. */
const former = new Map<string, string>()
const kept: Found[] = []
const at = new Map<string, Found>()
let twins = 0
for (const f of found) {
  const marks = [printOf(f.song), outline(f.song)]
  const twin = marks.find((m) => prints.has(m) && (!f.raw.wanted || (m === marks[0] && !droning(m)) || related(f, at.get(prints.get(m)!))))
  if (twin && !f.old) {
    twins++
    const first = at.get(prints.get(twin)!)
    if (f.raw.wanted) console.log('procurada já existia:', f.raw.title, '=', prints.get(twin), first?.raw.title ?? '(do app)')
    // O nome conferido à mão vale mais que o do arquivo.
    if (first && f.raw.wanted && !RENAMED[first.song.id] && !first.raw.wanted) { former.set(first.song.id, first.raw.title); [first.raw.title, first.raw.author, first.raw.style] = [f.raw.title, f.raw.author, f.raw.style]; Object.assign(first.song, { title: f.raw.title, author: f.raw.author, style: f.raw.style }) }
    if (first) first.rank += f.raw.wanted ? 3 : 0.25
    continue
  }
  const title = words(f.raw.title)
  const times = byTitle.get(title) ?? 0
  if (!f.old && !f.raw.wanted && times >= (GENERIC.test(plain(f.raw.title)) ? 6 : f.raw.author === 'Tradicional' ? 2 : 1)) { drop('título repetido'); continue }
  byTitle.set(title, times + 1)
  for (const m of marks) if (!prints.has(m)) prints.set(m, f.song.id)
  at.set(f.song.id, f)
  kept.push(f)
}
kept.sort((a, b) => b.rank - a.rank)

const shards: Record<string, unknown>[] = Array.from({ length: SHARDS }, () => ({}))
const lines: string[] = []
/** Todos os títulos de nomes.json que têm a mesma tradução são nomes da mesma música. */
const SAME = Map.groupBy(Object.keys(ALIAS), (k) => ALIAS[k]!)
/** Outros nomes, só para a busca: sem os que o título já diz. */
const alsoOf = (id: string, title: string, name: string, author: string) => {
  const has = ` ${words(title)} `
  const all = [...otherNames(title, author), ...(ALIAS[words(name)] ? SAME.get(ALIAS[words(name)]!)! : []), former.get(id) ?? '']
  return [...new Map(all.map((n) => [words(n), n])).entries()].filter(([w]) => w && !has.includes(` ${w} `)).map(([, n]) => n).join('; ')
}
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX']
const nth = (r: string) => ROMAN.indexOf(r.toUpperCase())
const MOVE: Record<string, string> = { praeludium: 'Prelúdio', prelude: 'Prelúdio', fuga: 'Fuga', sarabande: 'Sarabanda', gavotte: 'Gavota', gigue: 'Giga', menuet: 'Minueto', polonaise: 'Polonesa', bourree: 'Bourrée', air: 'Ária', alemande: 'Allemande' }
const move = (t: string) => t.trim().replace(/^\p{L}+/u, (w) => MOVE[w.toLowerCase()] ?? w)
/** Séries de Bach e Schumann que as partituras nomeiam só em inglês. */
const SERIES: [RegExp, (...m: string[]) => string][] = [
  [/^BWV ?(\d+)[: ]+(English|French) Suite (?:n[ºo.] ?)?([IVX]+)[ ,.:-]*(.*?)$/i, (_, b, k, n, x) => `Suíte ${/^e/i.test(k!) ? 'Inglesa' : 'Francesa'} nº ${nth(n!)}, BWV ${b}${x ? `: ${move(x)}` : ''}`],
  [/^BWV ?(\d+) The Well-Tempered Clavier Part (I+) (Praeludium|Fuga) ([IVX]+)$/i, (_, b, p, k, n) => `O Cravo Bem Temperado ${p}: ${move(k!)} nº ${nth(n!)}, BWV ${b}`],
  [/^BWV ?(\d+) Partita ([IVX]+) (.+)$/i, (_, b, n, x) => `Partita nº ${nth(n!)}, BWV ${b}: ${move(x!)}`],
  [/^BWV ?(\d+) Invention ([IVX]+)$/i, (_, b, n) => `Invenção nº ${nth(n!)}, BWV ${b}`],
  [/^BWV ?(\d+):? Sinfonia ([IVX]+)\b.*$/i, (_, b, n) => `Sinfonia nº ${nth(n!)}, BWV ${b}`],
  [/^BWV 988 Goldberg Variations: Variation ([IVX]+)$/i, (_, n) => `Variações Goldberg: Variação nº ${nth(n!)}`],
  [/^BWV ?(\d+) Little Prelude$/i, (_, b) => `Pequeno Prelúdio, BWV ${b}`],
  [/^Die Kunst der Fuge - Contrapunctus ([IVX]+)$/i, (_, n) => `A Arte da Fuga: Contrapunctus ${n}`],
  [/^Album for the Young Op\. 68 No\. (\d+)[ -]+(.+)$/i, (_, n, x) => `Álbum para a Juventude nº ${n}: ${x}`],
]
const local = (t: string) => { for (const [re, to] of SERIES) if (re.test(t)) return t.replace(re, to); return t }
const skills: string[] = []
const styles: Record<string, number> = {}
const levels = THREE.map(() => [0, 0, 0, 0, 0, 0])
for (const { song: s, notes, levels: own, needs: skilled } of kept) {
  const alias = ALIAS[words(s.title)]
  const named = local(s.title)
  if (named !== s.title && !former.has(s.id)) former.set(s.id, s.title)
  const title = alias && words(alias) !== words(s.title) ? `${alias} (${s.title})` : named
  const row = [title, s.author, s.origin, PACK_STYLES.indexOf(s.style), s.bpm, s.beatsPerBar, s.pulse ?? 0, s.cross ? 1 : 0, s.beats, notes]
  shards[shardOf(s.id)]![s.id] = row
  own.forEach((l, i) => { levels[i]![l]!++ })
  styles[s.style] = (styles[s.style] ?? 0) + 1
  const needs = skilled.map((list) => list.map((n) => {
    if (!skills.includes(n)) skills.push(n)
    return String.fromCharCode(97 + skills.indexOf(n))
  }).join(''))
  lines.push([s.id, title, s.author, s.origin, PACK_STYLES.indexOf(s.style), s.beatsPerBar, Math.ceil(s.beats / s.beatsPerBar - 0.01), own.join(''), ...needs, alsoOf(s.id, title, s.title, s.author)].join('\t'))
}
// Quem já estava e não saiu desta vez (a fonte mudou ou sumiu) fica como era: alguém pode ter a música nas favoritas.
let carried = 0
const made = new Set(lines.map((l) => l.slice(0, 9)))
const old = readFileSync(join(BEFORE, 'indice.tsv'), 'utf8').split('\n', 1)[0]!.split(' ')
for (const [id, { line, row }] of before) {
  // Recusada em titulos.json sai mesmo já estando: é melodia ainda protegida no Brasil.
  if (made.has(id) || RENAMED[id] === '') continue
  carried++
  shards[shardOf(id)]![id] = row
  const needs = line.slice(8, 11).map((l) => [...l].map((c) => {
    const n = old[c.charCodeAt(0) - 97]!
    if (!skills.includes(n)) skills.push(n)
    return String.fromCharCode(97 + skills.indexOf(n))
  }).join(''))
  lines.push([...line.slice(0, 8), ...needs, alsoOf(id, line[1]!, line[1]!, line[2]!)].join('\t'))
}
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
shards.forEach((s, i) => writeFileSync(join(OUT, `${i}.json`), JSON.stringify(s)))
writeFileSync(join(OUT, 'indice.tsv'), `${skills.join(' ')}\n${lines.join('\n')}\n`)
console.log(lines.length, 'músicas no acervo;', carried, 'mantidas do anterior;', twins, 'repetidas;', styles, 'níveis', levels)
console.log(why)
