import { Back } from '../components/Back.tsx'
import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { goalOf } from '../coach/plan.ts'
import { nextMode, songReport } from '../coach/progress.ts'
import { distance, knownSkills, type Distance } from '../coach/reach.ts'
import { Icon, Stars } from '../components/Icon.tsx'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { Prop, type PropName } from '../components/Prop.tsx'
import { Rail } from '../components/Rail.tsx'
import { Roll } from '../components/Roll.tsx'
import { byOf, KnownCard, SongCard, SongRow, useOpenSong, type Note } from '../components/SongCard.tsx'
import { Crate } from '../components/Crate.tsx'
import { Art, SongCover } from '../components/SongCover.tsx'
import { PORTRAITS } from '../content/art.ts'
import { FAMOUS } from '../content/famous.ts'
import { JOURNEYS, type Journey } from '../content/journeys.ts'
import { artOf, artOfKnown } from '../library/artwork.ts'
import { SKILLS } from '../content/lessons.ts'
import { pick, readyItems, type Item, type Sort } from '../library/items.ts'
import { loadPages, type TabPage } from '../library/pages.ts'
import { WorldResults } from '../library/World.tsx'
import { INSTRUMENTS } from '../music/instrument.ts'
import { STYLES, type Style } from '../music/song.ts'
import { usePlayer } from '../player.tsx'
import { go } from '../router.ts'
import { FavButton } from '../components/FavButton.tsx'
import { useFavorites } from '../store/favorites.ts'
import { Ways } from '../components/Ways.tsx'
import { useStore } from '../store/store.tsx'
import { itemsOf, useCollection } from './collection.ts'

const REACH: Record<Distance, string> = { near: 'Já consigo tocar', step: 'Falta uma técnica', far: 'Mais difíceis' }
const SORTS: Record<Sort, string> = { known: 'Mais conhecidas', easy: 'Mais fáceis', title: 'Título' }
const VIEWS = { '': 'Descobrir', todas: 'Todas', favoritas: 'Favoritas', minhas: 'Minhas' } as const
type View = keyof typeof VIEWS
const SHELF = 18
const count = (n: number) => n.toLocaleString('pt-BR')
/** Nome da estante e como o autor aparece no acervo. */
const MASTERS: [name: string, find: string][] = [
  ['Bach', 'Johann Sebastian Bach'], ['Beethoven', 'Beethoven'], ['Mozart', 'Mozart'], ['Chiquinha Gonzaga', 'Chiquinha Gonzaga'], ['Ernesto Nazareth', 'Nazareth'],
  ['Schubert', 'Schubert'], ['Tchaikovsky', 'Tchaikovsky'], ['Vivaldi', 'Vivaldi'], ['Händel', 'Handel'], ['Scott Joplin', 'Joplin'], ['O’Carolan', 'Carolan'], ['Chopin', 'Chopin'],
]

export function Songs({ view: asked = '', of = '' }: { view?: string | undefined; of?: string | undefined }) {
  const master = asked === 'autor' ? MASTERS.find(([name]) => name === of) : undefined
  const view: View | 'autor' | 'roteiros' = master ? 'autor' : asked === 'roteiros' ? asked : asked in VIEWS ? (asked as View) : ''
  const { attempts, coach, songs: own, today, instrument: inst } = useStore()
  const { open } = useOpenSong()
  const { listed, broken, retry } = useCollection()
  const favorites = useFavorites()
  const [query, setQuery] = useState('')
  const [style, setStyle] = useState<Style | null>(null)
  const [reach, setReach] = useState<Distance | null>(null)
  const [sort, setSort] = useState<Sort>('known')
  const [pages, setPages] = useState<TabPage[]>([])
  // Quem começa a buscar procura no acervo inteiro: um filtro esquecido não pode esconder a música.
  const search = (text: string) => {
    if (!query.trim() && text.trim()) { setStyle(null); setReach(null) }
    setQuery(text)
  }
  // O estilo escolhido pode estar fora da parte visível da fileira.
  const chips = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = chips.current
    const on = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && on) row.scrollLeft = on.offsetLeft - row.offsetLeft - 40
  }, [style, asked])
  const goal = goalOf(coach)
  const typed = useDeferredValue(query)
  // Em segundo plano: chegar depois não pode atrasar o primeiro quadro da aba.
  useEffect(() => void loadPages().then((p) => startTransition(() => setPages(p)), () => {}), [])

  const known = useMemo(() => knownSkills(attempts), [attempts])
  // `own` entra porque muda o que o app já tem pronto.
  const items = useMemo(() => [...readyItems(inst), ...(listed ? itemsOf(listed, inst) : [])], [inst, listed, own])
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const list = useMemo(() => pick(items, { query: typed, style, reach, sort }, known), [items, typed, style, reach, sort, known])
  const shelves = useMemo(() => {
    // Na mesma prateleira, nenhuma obra aparece duas vezes.
    const of = (d: Distance) => {
      const hung = new Set<string>()
      const out: Item[] = []
      for (const i of items) {
        if (out.length === SHELF) break
        if (i.lost || i.id === goal || distance(i.needs, known) !== d) continue
        const work = artOf(i.cover()).id
        if (hung.has(work)) continue
        hung.add(work)
        out.push(i)
      }
      return out
    }
    return { near: of('near'), step: of('step') }
  }, [items, known, goal])
  const styles = useMemo(() => {
    const n = new Map<Style, number>()
    for (const i of items) n.set(i.style, (n.get(i.style) ?? 0) + 1)
    return (Object.keys(STYLES) as Style[]).filter((s) => n.has(s)).map((s) => ({ id: s, n: n.get(s)! }))
  }, [items])
  const masters = useMemo(() => MASTERS.map(([name, find]) => ({ name, n: items.filter((i) => i.author.includes(find)).length })).filter((m) => m.n > 2), [items])
  const searching = typed.trim() !== ''
  const shown: View | 'busca' | 'autor' | 'roteiros' = searching ? 'busca' : view

  const note = (i: Item): Note => {
    const r = songReport(i.id, attempts, inst.id)
    const missing = i.needs.filter((n) => !known.has(n)).map((n) => SKILLS[n].name.toLowerCase())
    const text = i.id === goal ? 'Música da meta' : r.record !== null ? `Recorde ${r.record}` : i.lost ? `${i.lost} notas fora do alcance` : missing.length ? `Pede ${missing.slice(0, 2).join(' e ')}` : ''
    return { text, mine: i.id === goal || r.record !== null, stars: r.stars }
  }
  const shelf = (label: string, list: Item[]) => <section><h2>{label}</h2><Rail label={label}>{list.map((i) => <li key={i.id}><SongCard item={i} note={note(i)} /></li>)}</Rail></section>
  const row = (i: Item) => {
    const n = note(i)
    return <SongRow id={i.id} title={i.title} by={byOf(i).replace(/ \(\d{4}.*?\)/, '')} extra={n.text || `Nível ${i.level}, ${STYLES[i.style].toLowerCase()}`} cover={i.cover()} end={n.stars > 0 ? <Stars count={n.stars} /> : undefined} />
  }
  const surprise = () => {
    const pool = items.filter((i) => !i.lost && distance(i.needs, known) !== 'far')
    const one = pool[Math.floor(Math.random() * pool.length)]
    if (one) go(`musica/${one.id}`)
  }
  // A meta fica no centro; em volta, as que estão ao alcance hoje. Muda a cada dia, não a cada visita.
  const crate = useMemo(() => {
    const near = daily(items.filter((i) => !i.lost && i.id !== goal && distance(i.needs, known) !== 'far').slice(0, 60), today).slice(0, 14)
    const target = byId.get(goal)
    return target ? [...near.slice(0, 7), target, ...near.slice(7)] : near
  }, [items, byId, goal, known, today])
  const mine = items.filter((i) => i.own)

  return (
    <div className="songs">
      <header className="songs-head">
        <InstrumentPicker />
        <h1>Músicas</h1>
        <div className="songs-find">
          <label className="search"><Icon name="search" /><input type="search" value={query} onChange={(e) => search(e.target.value)} placeholder="Título, autor ou artista" aria-label="Buscar música" /></label>
          <button className="primary" onClick={() => go('adicionar')}><Icon name="plus" />Adicionar</button>
        </div>
        <div className="views" role="group" aria-label="O que mostrar">
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <a key={v} href={`#/musicas${v && `/${v}`}`} aria-current={v === shown ? 'true' : undefined} onClick={() => setQuery('')}>
              {VIEWS[v]}
              {v === 'todas' && listed && <small>{count(items.length)}</small>}
              {v === 'favoritas' && favorites.list.length > 0 && <small>{favorites.list.length}</small>}
              {v === 'minhas' && mine.length > 0 && <small>{mine.length}</small>}
            </a>
          ))}
        </div>
        <p className="unseen" role="status">{broken ? 'Sem internet, mostro as que já vêm no app.' : listed ? `${count(items.length)} prontas para tocar ${INSTRUMENTS[inst.id].on}` : 'Abrindo o acervo'}</p>
      </header>
      {broken && <p className="problem">Não consegui baixar o acervo. <button className="link" onClick={retry}>Tentar de novo</button></p>}

      {shown === '' && (
        <>
          <Crate items={crate} first={Math.max(0, crate.findIndex((i) => i.id === goal))} onOpen={(i, from) => void open(i.id, from)}>
            {(i) => (
              <>
                <p>{i.id === goal ? 'Música da sua meta' : note(i).text || STYLES[i.style]}</p>
                <h2>{i.title}</h2>
                <p>{byOf(i)}</p>
                <div className="actions">
                  <button className="primary" onClick={(e) => void open(i.id, e.currentTarget, 'ver')}><Icon name="play" fill />Ver tocando</button>
                  <button className="quiet" onClick={(e) => void open(i.id, e.currentTarget, nextMode(i.id, attempts, inst.id))}>Treinar</button>
                  <FavButton song={{ id: i.id, title: i.title, artist: i.author }} />
                </div>
                <button className="link surprise" onClick={surprise}><Icon name="shuffle" />Me surpreenda</button>
              </>
            )}
          </Crate>
          {favorites.list.length > 0 && <Shelf title="Suas favoritas" more="favoritas"><FavoriteCards limit={SHELF} byId={byId} note={note} /></Shelf>}
          {shelves.near.length > 0 && shelf('Você já consegue tocar', shelves.near)}
          <section>
            <div className="shelf-head"><h2>Roteiros</h2><a className="link" href="#/musicas/roteiros">Ver os {JOURNEYS.length}</a></div>
            <Rail label="Roteiros" wide>{JOURNEYS.slice(0, 8).map((j) => <li key={j.id}><JourneyCard journey={j} byId={byId} /></li>)}</Rail>
          </section>
          <section>
            <h2>Coleções</h2>
            <ul className="collections">
              {styles.filter((s) => s.id !== 'propria').map(({ id, n }) => {
                const art = artOf({ id: `colecao-${id}`, title: STYLES[id], style: id })
                return (
                  <li key={id}>
                    <button className="collection" style={{ '--ground': art.ground } as React.CSSProperties} onClick={() => { setStyle(id); go('musicas/todas') }}>
                      <Art of={art} size="big" /><span><strong>{STYLES[id]}</strong><small>{count(n)} músicas</small></span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
          {shelves.step.length > 0 && shelf('Falta aprender uma técnica', shelves.step)}
          <section>
            <h2>Famosas para ouvir e trazer</h2>
            <Rail label="Famosas">{FAMOUS.map(([title, artist]) => <li key={title}><KnownCard song={{ title, artist }} /></li>)}</Rail>
          </section>
          {masters.length > 0 && (
            <section>
              <h2>Grandes autores</h2>
              <Rail label="Grandes autores">
                {masters.map((m) => (
                  <li key={m.name}>
                    <button className="master" onClick={(e) => go(`musicas/autor/${encodeURIComponent(m.name)}`, e.currentTarget)}>
                      {PORTRAITS[m.name] && <img src={`/arte/autores/${PORTRAITS[m.name]}.webp`} width="480" height="480" loading="lazy" alt="" />}
                      <strong>{m.name}</strong><small>{count(m.n)} músicas</small>
                    </button>
                  </li>
                ))}
              </Rail>
            </section>
          )}
          <button className="primary see-all" onClick={() => { setStyle(null); go('musicas/todas') }}>Ver todas as {count(items.length)}</button>
        </>
      )}

      {shown === 'roteiros' && (
        <section>
          <Back />
          <h2>Roteiros <small>{JOURNEYS.length}</small></h2>
          <ul className="journeys">{JOURNEYS.map((j) => <li key={j.id}><JourneyCard journey={j} byId={byId} /></li>)}</ul>
        </section>
      )}

      {shown === 'autor' && master && (() => {
        const works = items.filter((i) => i.author.includes(master[1]))
        return (
          <section>
            <Back />
            <div className="master-top">
              {PORTRAITS[master[0]] && <img src={`/arte/autores/${PORTRAITS[master[0]]}.webp`} width="480" height="480" alt="" />}
              <h2>{master[0]} <small>{count(works.length)} {works.length === 1 ? 'música' : 'músicas'}</small></h2>
            </div>
            <Roll items={works} label={`Músicas de ${master[0]}`}>{row}</Roll>
          </section>
        )
      })()}

      {shown === 'favoritas' && (
        <section>
          {favorites.list.length ? <><FavoritesTop byId={byId} /><ul className="record-grid"><FavoriteCards byId={byId} note={note} /></ul></> : (
            <Blank of="favoritas" title="Guarde aqui o que você quer tocar" text="Toque no coração de qualquer música, pronta ou não. Ela aparece nesta estante.">
              <a className="primary" href="#/musicas">Descobrir músicas</a>
            </Blank>
          )}
        </section>
      )}

      {shown === 'minhas' && (
        <section>
          <h2>Trazidas por você <small>{mine.length}</small></h2>
          {mine.length > 60 ? <Roll items={mine} label="Trazidas por você">{row}</Roll> : mine.length ? <ul className="record-grid">{mine.map((i) => <li key={i.id}><SongCard item={i} note={note(i)} /></li>)}</ul> : (
            <div className="tray">
              <p>Traga a música que falta. O app adapta para {INSTRUMENTS[inst.id].the} e mostra como tocar.</p>
              <Ways />
            </div>
          )}
        </section>
      )}

      {(shown === 'todas' || shown === 'busca' && (list.length > 0 || style || reach)) && (
        <section>
          <h2>{searching ? 'Prontas para tocar' : style ? STYLES[style] : 'Todas as músicas'} <small>{count(list.length)}</small></h2>
          {(!searching || list.length > 8 || style || reach) && <div className="filters">
            <div className="chips" ref={chips} role="group" aria-label="Estilo">
              <button className="chip-button" aria-pressed={!style} onClick={() => setStyle(null)}>Todos</button>
              {styles.map(({ id: s }) => <button key={s} className="chip-button" aria-pressed={style === s} onClick={() => setStyle(style === s ? null : s)}>{STYLES[s]}</button>)}
            </div>
            <div className="filters-row">
              <label className="field"><span>Dificuldade</span>
                <select value={reach ?? ''} onChange={(e) => setReach((e.target.value || null) as Distance | null)}>
                  <option value="">Qualquer uma</option>
                  {(Object.keys(REACH) as Distance[]).map((r) => <option key={r} value={r}>{REACH[r]}</option>)}
                </select>
              </label>
              <label className="field"><span>Ordem</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  {(Object.keys(SORTS) as Sort[]).map((s) => <option key={s} value={s}>{SORTS[s]}</option>)}
                </select>
              </label>
            </div>
          </div>}
          {list.length === 0 && (listed || broken) && <p className="hint">Nenhuma música com esses filtros. <button className="link" onClick={() => { setStyle(null); setReach(null) }}>Limpar filtros</button></p>}
          <Roll items={list} label="Músicas">{row}</Roll>
        </section>
      )}
      <WorldResults query={typed} inst={inst.id} ready={list} pages={pages} near={shelves.near.slice(0, 4)} />
    </div>
  )
}

function Shelf({ title, more, children }: { title: string; more: string; children: ReactNode }) {
  return (
    <section>
      <div className="shelf-head"><h2>{title}</h2><a className="link" href={`#/musicas/${more}`}>Ver todas</a></div>
      <Rail label={title}>{children}</Rail>
    </section>
  )
}

function FavoriteCards({ byId, note, limit }: { byId: Map<string, Item>; note: (i: Item) => Note; limit?: number }) {
  const { list } = useFavorites()
  return list.slice(0, limit).map((f) => {
    const item = f.id ? byId.get(f.id) : undefined
    return <li key={f.id ?? `${f.title}|${f.artist}`}>{item ? <SongCard item={item} note={note(item)} /> : <KnownCard song={f} note={f.id ? 'Fora deste aparelho' : 'Falta trazer as notas'} />}</li>
  })
}

/** A estante das favoritas é um disco só dela: as capas em leque e o botão que toca tudo em sequência. */
function FavoritesTop({ byId }: { byId: Map<string, Item> }) {
  const { list } = useFavorites()
  const { playAll } = usePlayer()
  const ready = list.flatMap((f) => (f.id && byId.has(f.id) ? [f.id] : []))
  const first = list[0]!
  const art = (f: typeof first) => (f.id && byId.has(f.id) ? artOf(byId.get(f.id)!.cover()) : artOfKnown(f.title, f.artist))
  return (
    <header className="fav-top bleed" style={{ '--ground': art(first).ground } as React.CSSProperties}>
      <div className="fav-fan" aria-hidden="true">{list.slice(0, 5).map((f, n, all) => <span key={f.id ?? `${f.title}|${f.artist}`} className="cover" style={{ '--n': n - (all.length - 1) / 2 } as React.CSSProperties}><Art of={art(f)} size="big" /></span>)}</div>
      <div>
        <h2>Favoritas</h2>
        <p>{list.length === 1 ? '1 música' : `${list.length} músicas`}{ready.length < list.length && `, ${ready.length} com notas prontas`}</p>
        {ready.length > 0 && <div className="actions">
          <button className="primary" onClick={() => playAll(ready)}><Icon name="play" fill />Ouvir todas</button>
          {ready.length > 2 && <button className="quiet" onClick={() => playAll(ready.map((id) => [Math.random(), id] as const).toSorted(([a], [b]) => a - b).map(([, id]) => id))}><Icon name="shuffle" />Misturar</button>}
        </div>}
      </div>
    </header>
  )
}

function Blank({ of, title, text, children }: { of: PropName; title: string; text: string; children: ReactNode }) {
  return <div className="blank"><Prop of={of} size="full" /><h3>{title}</h3><p>{text}</p>{children}</div>
}

/** Um roteiro é uma pilha de discos com um motivo. */
function JourneyCard({ journey, byId }: { journey: Journey; byId: Map<string, Item> }) {
  const songs = journey.songs.map((id) => byId.get(id)).filter((i) => !!i)
  const front = songs[0]
  if (!front) return null
  return (
    <button className="journey" style={{ '--ground': artOf(front.cover()).ground } as React.CSSProperties} onClick={() => go(`roteiro/${journey.id}`)}>
      <span className="journey-stack">{songs.slice(0, 4).map((i) => <SongCover key={i.id} song={i.cover()} />)}</span>
      <strong>{journey.name}</strong><span>{journey.text}</span><small>{songs.length} músicas</small>
    </button>
  )
}

/** Sorteio que só muda com o dia. */
function daily<T extends { id: string }>(list: T[], day: string): T[] {
  const dice = (id: string) => [...day + id].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
  return list.toSorted((a, b) => dice(a.id) - dice(b.id))
}
