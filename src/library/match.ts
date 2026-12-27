import { plain } from '../text.ts'
import { SONGS } from '../content/songs.ts'
import { loadAcervo } from './acervo.ts'
import { findKnown, type Known } from './known.ts'
import { isPacked } from './pack.ts'
import { WORKS } from './works.ts'

/** O bastante de uma melodia livre para comparar: serve para o acervo e para as músicas que já vêm no app. */
export interface Playable {
  id: string
  title: string
  author: string
  origin?: string
}

/** O que se sabe da música procurada. */
export interface Asked {
  title: string
  artist?: string
  /** Quem compôs, quando não é quem canta. */
  author?: string
  /** Marca do índice: todos os autores morreram há mais de 70 anos. */
  free?: boolean
  year?: number
}

const LITTLE = new Set('the a an o os as um uma la le les l el los las il lo gli i der die das den ein eine de do da dos das du del della di d of e et and und y to for from in no na em en et ao s'.split(' '))
/** Partes de obra e palavras soltas: sozinhas, não dizem qual é a música. */
const GENERIC = new Set(`symphony sonata sonatina concerto prelude nocturne waltz mass march minuet menuet gavotte bourree polonaise polka mazurka etude fugue fuga invention
  adagio andante andantino allegro allegretto largo larghetto lento presto vivace scherzo rondo aria arietta air ayre romance berceuse serenade serenata intermezzo impromptu ballade
  overture suite variations theme tema fantasia rhapsody quartet quintet trio duo duet canon canone chorale choral hymn hino himno anthem psalm salmo song songs lied lieder cancao cancion canzone chanson
  dance dances danza danca danse tanz reel jig hornpipe strathspey galop gigue sarabande allemande courante musette siciliano siciliana pastorale barcarolle capriccio bagatelle humoresque elegy elegie
  piano violin viola cello flute flauta clarinet oboe horn trumpet guitar organ harpsichord orchestra orquestra string strings recorder solo voice piece pieces pecas melody melodia air tune
  gloria kyrie sanctus agnus dei credo benedictus sanctus amen magnificat requiem stabat mater te deum jubilate deo ave maria regina salve alleluia hallelujah
  major minor maior menor moll dur flat sharp op number movement mvt part spring summer autumn winter love amor night morning evening farewell adieu lullaby carnival christmas natal
  lamento lament madrigal motet cantata tango samba choro maxixe schottisch modinha valse valsa habanera bolero tarantella saltarello pavane pavana galliard branle ronde round`.split(/\s+/))

/** A mesma palavra em línguas diferentes. */
const SAME: Record<string, string> = Object.fromEntries(Object.entries({
  symphony: 'sinfonia symphonie sinfonie simfonia symphonies sinfonias', concerto: 'concert concierto konzert concertos concerti concertos', sonata: 'sonate sonaten sonatas', prelude: 'preludio preludium praeludium preludios preludes',
  nocturne: 'noturno nocturno nocturnes noturnos notturno', waltz: 'valsa valse walzer vals waltzes valsas valses', mass: 'missa messe misa', march: 'marcha marche marsch marcia', minuet: 'menuet menuett menuetto minueto minuetto menuets minuets',
  invention: 'invencao invencion inventio invencoes inventions', etude: 'estudo estudio etudes study', fugue: 'fuga fuge', chorale: 'choral coral', overture: 'abertura ouverture obertura', quartet: 'quarteto quartett quatuor', quintet: 'quinteto quintett',
  variations: 'variacoes variationen variation', rhapsody: 'rapsodia rhapsodie', polonaise: 'polonesa polonesas polonaises', mazurka: 'mazurkas mazurca mazurcas', serenade: 'serenata', bourree: 'bouree', partita: 'partitas', violin: 'violino violine violon', cello: 'violoncelo violoncello', trumpet: 'trompete trompette tromba', flute: 'flauta flote',
  clarinet: 'clarinete klarinette', guitar: 'violao guitarra guitare', organ: 'orgao orgel', string: 'cordas streich cordes strings', requiem: 'requiems',
}).flatMap(([to, from]) => from.split(' ').map((w) => [w, to])))

const NUMBERS: Record<string, string> = { first: '1', second: '2', third: '3', fourth: '4', fifth: '5', sixth: '6', seventh: '7', ninth: '9', quinta: '5', nona: '9' }
const KEYS = /\b(in|em|en|as|es)\s+(([a-g]|do|re|mi|fa|sol|la|si|ut)( |-)?(flat|sharp|sustenido|bemol|#|b|diese|es|is|♭|♯)?( |-)?)(major|minor|maior|menor|dur|moll|majeur|mineur|bemol maior)?\b|\b[a-h](is|es)?[- ](dur|moll|major|minor)\b/g

const fold = (s: string) => plain(s).replace(/[’'`´ʻ]/g, '').replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/đ/g, 'd').replace(/ł/g, 'l')

/** Códigos de catálogo: BWV 147, K. 331, Op. 9 nº 2. Com o mesmo autor, um código igual resolve sozinho. */
function codesOf(text: string): string[] {
  const s = fold(text)
  const out: string[] = []
  // Os do apêndice (Anh.) têm numeração própria.
  if (!/\banh/.test(s)) for (const [, kind, , n, more] of s.matchAll(/\b(bwv|kv|k|hwv|rv|woo|d|hob)(\. ?| )?(anh\. ?)?(\d+[a-z]{0,2})\b(?:\s*[/,-]?\s*n[ro]?[.º°]*\s*(\d+))?/g)) {
    out.push(`${kind === 'kv' ? 'k' : kind}${n}${more ? `/${more}` : ''}`)
  }
  for (const [, op, no] of s.matchAll(/\bop(?:us|\.)?\s*(?:posth\.?\s*)?(\d+)[a-z]?\b(?:[\s,/-]*(?:n[ro]?[.ºo°]*|number)\s*(\d+))?/g)) out.push(no ? `op${op}/${no}` : `op${op}`)
  // "Prélude no. 16, Op. 28": nos cadernos de prelúdios o número vem antes.
  const [, no] = /\bprelud\w*\W+n[ro]?[.º°]*\s*(\d+)\b/.exec(s) ?? []
  return no ? out.map((c) => (/^op\d+$/.test(c) ? `${c}/${no}` : c)) : out
}
/** Um código aponta uma peça só; "Op. 28" sozinho aponta um caderno inteiro. */
const exact = (code: string) => !code.startsWith('op') || code.includes('/')

/** Códigos diferentes são peças diferentes, mesmo com o nome igual. "Op. 9" combina com "Op. 9 nº 2". */
const clash = (a: string[], b: string[]) => a.length > 0 && b.length > 0 && !a.some((x) => b.some((y) => x === y || x.startsWith(`${y}/`) || y.startsWith(`${x}/`)))

interface Name {
  /** Palavras que importam, na ordem, sem artigos. */
  key: string
  words: string[]
  /** Só com palavras que não dizem qual música é. */
  vague: boolean
  numbers: string[]
}

function nameOf(raw: string): Name {
  const clean = fold(raw).replace(KEYS, ' ')
    .replace(/\b(bwv|kv|k|hwv|rv|woo|hob)\.? ?(anh\.? ?)?\d+[a-z]{0,2}\b/g, ' ').replace(/\bop(us|\.)? ?(posth\.? ?)?\d+[a-z]?\b/g, ' ')
    .replace(/\bn(?:o|r|[.º°])*[.º°]\s*(\d)/g, ' $1').replace(/\b(?:no|nr|numero|number) (\d)/g, ' $1').replace(/(\d)(st|nd|rd|th|er|eme|o|a)\b/g, '$1')
  const words = clean.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter((w) => w && !LITTLE.has(w)).map((w) => SAME[w] ?? NUMBERS[w] ?? w)
  const names = words.filter((w) => !/^\d+$/.test(w))
  return { key: words.join(' '), words, vague: names.every((w) => GENERIC.has(w) || w.length < 3), numbers: words.filter((w) => /^\d+$/.test(w)) }
}

/** Nome e sobrenome, sem datas, títulos nem "Júnior". */
export function person(raw: string): string[] {
  return fold(raw).replace(/\(.*?\)/g, ' ').replace(/[^\p{L}]+/gu, ' ').trim().split(' ')
    .filter((w) => w && !/^(sir|dr|von|van|der|den|de|da|do|dos|la|di|the|musico|nd|baronet|e)$/.test(w))
    .map((w) => w.replace(/y/g, 'i').replace(/ae|oe/g, (m) => m[0]!).replace(/ck?h?/g, 'k').replace(/ph/g, 'f').replace(/w|ff/g, 'v').replace(/tsk|tk/g, 'k').replace(/ii?$|ij$/g, 'i'))
}

const alike = (a: string, b: string) => a === b || (a.length === 1 || b.length === 1 ? a[0] === b[0] : a.length > 3 && b.length > 3 && a.slice(0, 3) === b.slice(0, 3))

/** A mesma pessoa: sobrenome igual e nenhum prenome que contradiga. "Johann Christian Bach" não é "Johann Sebastian Bach". */
export function samePerson(a: string, b: string): boolean {
  const [x, y] = [person(a), person(b)].toSorted((p, q) => p.length - q.length) as [string[], string[]]
  if (!x.length) return false
  // Sobrenome sozinho só basta quando é comprido: "Smith" ou "Adam" é gente demais.
  // Nome artístico de uma palavra só, igual dos dois lados: Sinhô.
  if (x.length === 1) return y.length === 1 ? x[0] === y[0] : x[0]!.length > 5 && y.includes(x[0]!)
  const family = x.at(-1)!
  if (!y.includes(family)) return false
  const rest = [...y]
  return x.every((w) => {
    const i = w === family ? rest.indexOf(w) : rest.findIndex((v) => alike(v, w))
    if (i < 0) return false
    rest.splice(i, 1)
    return true
  })
}

const peopleOf = (s: string) => s.split(/\s*(?:,|;|&|\/|\be\b|\band\b)\s*/).filter(Boolean)
const FOLK = /tradi[ct]ion|tradicional|folklor|folclor|\banon|popular|volkslied/i
const isFolk = (author: string) => FOLK.test(fold(author))

/** Cadernos de baile dos séculos 18 e 19: muitas vezes o nome é de uma canção famosa e a melodia é outra. */
const DANCE_BOOK = /Kerr|Ryan|Jean White|Aird|Köhler|Athole|Elias Howe|Musician's Companion|Hamilton|Gow|Caledonian|Dancing Master/

/** Textos latinos que centenas de autores musicaram: sem o mesmo autor, o nome igual não diz nada. */
const LATIN = /^(laudate|dixit|beatus|nunc dimittis|salve|adoramus|tantum ergo|panis|sicut|miserere|veni|pange|ave|locus|cantate|jesu dulcis|o salutaris|regina|domine|gloria|kyrie|sanctus|agnus|confitebor|in te|o magnum|puer natus|resonet)\b/
/** Só o acompanhamento: ninguém procura por isso. */
const BACKING = /accompaniment only|ba[is]+[sx]o cont[ií]nuo|continuo part/i

/** Entre várias versões, a que traz o tema de verdade e não uma voz de apoio; e o trecho que todo mundo espera quando pede a obra inteira. */
const BEST = new Set(['a5a8d6b3f',
  // Primavera, Aleluia, O Cisne, Dança Húngara nº 5, Lacrimosa, Marcha Fúnebre, Para Elisa, Clair de Lune.
  'a40553418', 'a42c843ef', 'aa250498e', 'a21f5f0ef', 'ab181c9ca', 'afd14718d', 'ae579e916', 'aaec3237f',
  // Hino da Alemanha, Invenção nº 1, Prelúdio em Dó, Concerto para Violino de Mendelssohn, Canção do Toureador.
  'ac9e92ac1', 'a95adfcc1', 'a5f9cf2bf', 'a39e48334', 'a32706e1c'])

interface Entry<T> {
  it: T
  folk: boolean
  /** Do nome inteiro para os pedaços. */
  names: Name[]
  codes: string[]
  dance: boolean
  /** Arranjos, partes e trechos ficam atrás da melodia limpa; as revisadas do app vêm antes. */
  mess: number
}

const MESS = /\b(satb|ttbb|ssa|descant|background|horn|trombone|violinviola|quintet|quartet|seconds?o?|secondo|part|wip|bass|tenor|soprano|continuo|harpsichord|saxophone|korstemmer|rearranged|variation|repetitions|page|ouverture|medley|version|v\d|easy|practice\w*|strings?|flute|intro|canon a)\b/

/** Pedaços do título que também são nomes: fora e dentro dos parênteses, antes e depois do traço, a obra depois do "from". */
function namesOf(title: string, author: string): Name[] {
  const surname = person(author).at(-1) ?? '-'
  const bare = title.replace(/\.\s*[A-Z][\w&]*\.\d+.*$/, '').replace(/\s*[([]\d+[)\]]\s*$/, '')
  const parts = new Set<string>([bare, bare.replace(/[([].*?[)\]]/g, ' ')])
  for (const [, inside] of bare.matchAll(/[([](.*?)[)\]]/g)) for (const p of [inside!, ...inside!.split(', ')]) parts.add(p)
  // "Habanera, de Carmen" também se procura só como "Habanera".
  for (const p of [...parts]) parts.add(p.replace(/, (?:de|d[aeo]s?|das) .*$/, ''))
  for (const p of [...parts]) {
    // "Beethoven Sinfonie Nr 7" é a sinfonia, dita com o nome do autor junto.
    const words = p.split(/\s+/)
    const without = words.filter((w) => { const [q] = person(w.replace(/'s$|’s$/, '')); return !(q && q.length > 3 && q === surname) })
    if (without.length < words.length) parts.add(without.join(' ').replace(/^(\W*(J\.? ?S|W\.? ?A|G\.? ?F|F|A|L|E|J|C|Johann Sebastian|Wolfgang Amadeus|Ludwig van|Felix|Franz|Robert|Edvard|Antonin|Claude|Erik|Johannes)\.?)\s+/i, '').replace(/\s(by|de|di|von)\s*$/i, ''))
  }
  for (const p of [...parts]) for (const cut of p.split(/\s+[-–—]+\s+|\s*[:;]\s+|\s+(?:from(?: the)?|uit|aus der)\s+/i)) parts.add(cut)
  const seen = new Map<string, Name>()
  for (const p of parts) {
    const name = nameOf(p)
    // "Sinfonia nº 1 (Beethoven)": o parêntese é o autor, não o nome.
    if (name.key === surname || person(p).every((w) => person(author).includes(w))) continue
    if (name.key && !seen.has(name.key)) seen.set(name.key, name)
  }
  return [...seen.values()]
}

interface Alias {
  by: string
  /** Outros nomes da mesma coisa. */
  same: string[]
  /** Trechos da obra, quando o nome é o da obra inteira. */
  parts: string[]
  codes: string[]
  /** Os mesmos nomes como se escrevem, para a busca. */
  called: string[]
}
const aliases = new Map<string, Alias[]>()
for (const [by, ...names] of WORKS) {
  const keys = (list: string[]) => list.map((n) => nameOf(n).key)
  const whole = keys(names.filter((n) => typeof n === 'string')).filter((k) => /\p{L}/u.test(k))
  const codes = names.flatMap((n) => (typeof n === 'string' ? codesOf(n).filter(exact) : []))
  const pieces = names.filter((n) => typeof n !== 'string')
  const parts = pieces.map(keys)
  const plainNames = names.filter((n) => typeof n === 'string')
  const put = (key: string, alias: Alias) => aliases.set(key, [...(aliases.get(key) ?? []), alias])
  for (const k of whole) put(k, { by, same: whole, parts: parts.flat(), codes, called: plainNames })
  parts.forEach((p, i) => { for (const k of p) put(k, { by, same: p, parts: [], codes: [], called: [...pieces[i]!, ...plainNames.slice(0, 2)] }) })
}
const wrote = (by: string, people: string[]) => people.some((p) => person(p).includes(person(by)[0]!))

/** Os outros nomes de uma música do acervo: quem procura "Für Elise" acha "Para Elisa". */
export function otherNames(title: string, author: string): string[] {
  const found = namesOf(title, author).flatMap((n) => aliases.get(n.key) ?? []).filter(({ by }) => (by === '-' ? isFolk(author) : wrote(by, [author])))
  return [...new Set(found.flatMap((a) => a.called))]
}

interface Shelf<T> {
  byKey: Map<string, Entry<T>[]>
  byCode: Map<string, Entry<T>[]>
  /** Pelo opus sem o número: "Op. 28" acha todo prelúdio do caderno. */
  byOpus: Map<string, Entry<T>[]>
}

const shelves = new WeakMap<readonly Playable[], Shelf<Playable>>()

function shelfOf<T extends Playable>(list: readonly T[]): Shelf<T> {
  const ready = shelves.get(list) as Shelf<T> | undefined
  if (ready) return ready
  const shelf: Shelf<T> = { byKey: new Map(), byCode: new Map(), byOpus: new Map() }
  const put = (map: Map<string, Entry<T>[]>, key: string, e: Entry<T>) => {
    const old = map.get(key)
    if (old) old.push(e)
    else map.set(key, [e])
  }
  for (const [i, it] of list.entries()) {
    if (BACKING.test(it.title)) continue
    const names = namesOf(it.title, it.author)
    const e: Entry<T> = { it, folk: isFolk(it.author), names, codes: codesOf(it.title), dance: DANCE_BOOK.test(it.origin ?? ''), mess: (MESS.test(fold(it.title)) ? 2 : 0) + it.title.length / 80 + (1.5 * i) / list.length - (isPacked(it.id) && !BEST.has(it.id) ? 0 : 20) }
    for (const n of names) put(shelf.byKey, n.key, e)
    for (const c of e.codes) if (exact(c)) put(shelf.byCode, c, e)
    for (const c of e.codes) if (c.startsWith('op')) put(shelf.byOpus, c.split('/')[0]!, e)
  }
  shelves.set(list, shelf)
  return shelf
}

/** Palavras com conteúdo: "Cuckoo" pode ser qualquer coisa; "The Twelve Days of Christmas" é uma só. */
const weight = (n: Name) => n.words.filter((w) => w.length > 2 && !GENERIC.has(w) && !/^\d+$/.test(w)).length

/**
 * As versões livres de uma música conhecida, da melhor para a pior.
 * Nome igual não basta: o autor precisa bater, ou a música ser tradicional dos dois lados.
 * Assim uma melodia livre homônima nunca aparece como a música protegida de um artista de hoje.
 */
export function candidatesFor<T extends Playable>({ title, artist = '', author = '', free = false, year }: Asked, list: readonly T[]): T[] {
  const shelf = shelfOf(list)
  // Com o compositor informado, quem canta não prova nada: qualquer um pode ter gravado outra com o mesmo nome.
  const people = peopleOf(author || artist)
  // Uma canção de antes de 1890 já é de todos, mesmo quando o índice não sabe quem fez.
  const old = year !== undefined && year > 0 && year < 1890
  // Livre e sem ninguém no crédito é o que o índice diz de uma música tradicional.
  const folk = isFolk(author) || (!author && (isFolk(artist) || (free && !artist)))
  // Num pedido com o nome do autor entre parênteses, ele não faz parte do título.
  const names = namesOf(title, people[0] ?? '').filter((n, i) => i === 0 || n.words.length > 1 || n.key.length > 4)
  const codes = codesOf(title)
  const found = new Map<T, number>()
  const keep = (e: Entry<T>, score: number) => found.set(e.it, Math.max(found.get(e.it) ?? -Infinity, score - e.mess))
  const mine = (e: Entry<T>) => !e.folk && people.some((p) => samePerson(p, e.it.author))

  for (const c of codes.filter(exact)) for (const e of shelf.byCode.get(c) ?? []) if (mine(e)) keep(e, 100)
  // "Noturnos, Op. 9" aceita o nº 2; "Noturno Op. 9 nº 1" não.
  for (const c of codes.filter((x) => x.startsWith('op'))) for (const e of shelf.byOpus.get(c.split('/')[0]!) ?? []) if (mine(e) && !clash([c], e.codes)) keep(e, 74)
  names.forEach((name, i) => {
    for (const e of shelf.byKey.get(name.key) ?? []) {
      if (clash(codes, e.codes) || (e.folk && e.dance)) continue
      const whole = i === 0 && e.names[0]!.key === name.key ? 10 : 0
      if (mine(e)) {
        // "Prelúdio" sozinho não diz qual; "Sinfonia nº 5" diz.
        const single = /^(requiem|magnificat|ave maria|stabat mater|te deum|habanera|pavane)$/.test(name.key)
        if (!name.vague || name.numbers.length > 0 && name.words.length > 1 || single) keep(e, 80 + whole)
      } else if (LATIN.test(name.key)) continue
      else if (e.folk && (folk || (old && !author))) {
        const enough = folk || !artist ? weight(name) === 1 && whole && name.key.length > 6 : false
        if (enough || weight(name) >= (free ? 3 : 2)) keep(e, 60 + whole)
      } else if (i === 0 && weight(name) >= 3 && (e.folk ? free || old : old && !author)) keep(e, 50)
    }
    for (const { by, same, parts, codes: known } of aliases.get(name.key) ?? []) {
      const trad = by === '-'
      if (!(trad ? folk || free || old : wrote(by, people)) || clash(codes.filter(exact), known)) continue
      for (const c of known) for (const e of shelf.byCode.get(c) ?? []) if (!clash(codes, e.codes) && wrote(by, [e.it.author])) keep(e, 71)
      // Quem procura a abertura não quer uma ária da mesma ópera.
      for (const key of [...same, ...(/overture|ouverture|abertura/i.test(title) ? [] : parts)]) for (const e of shelf.byKey.get(key) ?? []) {
        if (!clash(codes, e.codes) && (trad ? e.folk : wrote(by, [e.it.author]))) keep(e, key === name.key ? 72 : same.includes(key) ? 71 : 68)
      }
    }
  })
  return [...found].toSorted((a, b) => b[1] - a[1]).map(([it]) => it)
}

/** A versão livre de uma música conhecida, ou nada. Pelo artista, só vale se ele for o autor ou se a música for livre. */
export const playableFor = <T extends Playable>(title: string, artist: string, list: readonly T[], free = false, author = ''): T | null =>
  candidatesFor({ title, artist, author, free }, list)[0] ?? null

let everything: Promise<Playable[]> | null = null

/** As músicas revisadas do app e o acervo inteiro, numa lista só. A mesma lista sempre: a busca nela fica pronta uma vez. */
export function loadPlayable(): Promise<Playable[]> {
  everything ??= loadAcervo().then((packed) => [...SONGS, ...packed]).catch((e: unknown) => {
    everything = null
    throw e
  })
  return everything
}

/**
 * Para a página de uma música conhecida: as versões livres que já tocam no app, da melhor para a pior.
 * O endereço da página não leva o compositor, então ele é procurado no índice. Sem internet, valem as que vêm no app.
 */
export async function findPlayable(known: Known): Promise<Playable[]> {
  const [list, full] = await Promise.all([loadPlayable().catch(() => SONGS), known.author ? known : findKnown(known.title, known.artist).catch(() => null)])
  return candidatesFor({ ...known, ...full }, list)
}
