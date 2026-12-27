import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react'
import { goalOf } from '../coach/plan.ts'
import { nextMode, songReport } from '../coach/progress.ts'
import { distance, knownSkills, type Distance } from '../coach/reach.ts'
import { Icon, Stars } from '../components/Icon.tsx'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { Rail } from '../components/Rail.tsx'
import { Roll } from '../components/Roll.tsx'
import { byOf, KnownCard, SongCard, SongRow, useOpenSong, type Note } from '../components/SongCard.tsx'
import { coverField, INK, onInk, SongCover } from '../components/SongCover.tsx'
import { SKILLS } from '../content/lessons.ts'
import { songById } from '../content/songs.ts'
import { pick, readyItems, type Item, type Sort } from '../library/items.ts'
import { loadPages, showcase, type TabPage } from '../library/pages.ts'
import { WorldResults } from '../library/World.tsx'
import { INSTRUMENTS } from '../music/instrument.ts'
import { STYLES, type Style } from '../music/song.ts'
import { Listen } from '../player.tsx'
import { go } from '../router.ts'
import { useFavorites } from '../store/favorites.ts'
import { Ways } from '../components/Ways.tsx'
import { useStore } from '../store/store.tsx'
import { ground } from './SongPage.tsx'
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

export function Songs({ view: asked = '' }: { view?: string | undefined }) {
  const view: View = asked in VIEWS ? (asked as View) : ''
  const { attempts, coach, songs: own, instrument: inst } = useStore()
  const { listed, broken, retry } = useCollection()
  const favorites = useFavorites()
  const [query, setQuery] = useState('')
  const [style, setStyle] = useState<Style | null>(null)
  const [reach, setReach] = useState<Distance | null>(null)
  const [sort, setSort] = useState<Sort>('known')
  const [pages, setPages] = useState<TabPage[]>([])
  const goal = goalOf(coach)
  const typed = useDeferredValue(query)
  useEffect(() => void loadPages().then(setPages, () => {}), [])

  const known = useMemo(() => knownSkills(attempts), [attempts])
  // `own` entra porque muda o que o app já tem pronto.
  const items = useMemo(() => [...readyItems(inst), ...(listed ? itemsOf(listed, inst) : [])], [inst, listed, own])
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const list = useMemo(() => pick(items, { query: typed, style, reach, sort }, known), [items, typed, style, reach, sort, known])
  const shelves = useMemo(() => {
    const of = (d: Distance) => items.filter((i) => !i.lost && i.id !== goal && distance(i.needs, known) === d).slice(0, SHELF)
    return { near: of('near'), step: of('step') }
  }, [items, known, goal])
  const styles = useMemo(() => {
    const n = new Map<Style, number>()
    for (const i of items) n.set(i.style, (n.get(i.style) ?? 0) + 1)
    return (Object.keys(STYLES) as Style[]).filter((s) => n.has(s)).map((s) => ({ id: s, n: n.get(s)! }))
  }, [items])
  const masters = useMemo(() => MASTERS.map(([name, find]) => ({ name, n: items.filter((i) => i.author.includes(find)).length })).filter((m) => m.n > 2), [items])
  const famous = useMemo(() => showcase(pages, 60), [pages])
  const searching = typed.trim() !== ''
  const shown: View | 'busca' = searching ? 'busca' : view

  const note = (i: Item): Note => {
    const r = songReport(i.id, attempts, inst.id)
    const missing = i.needs.filter((n) => !known.has(n)).map((n) => SKILLS[n].name.toLowerCase())
    const text = i.id === goal ? 'Música da meta' : r.record !== null ? `Recorde ${r.record}` : i.lost ? `${i.lost} notas fora do alcance` : missing.length ? `Pede ${missing.slice(0, 2).join(' e ')}` : ''
    return { text, mine: i.id === goal || r.record !== null, stars: r.stars }
  }
  const shelf = (label: string, list: Item[]) => <section><h2>{label}</h2><Rail label={label}>{list.map((i) => <li key={i.id}><SongCard item={i} note={note(i)} /></li>)}</Rail></section>
  const row = (i: Item) => {
    const n = note(i)
    return <SongRow id={i.id} title={i.title} by={byOf(i)} extra={`Nível ${i.level}. ${n.text || STYLES[i.style]}`} cover={i.cover()} end={n.stars > 0 ? <Stars count={n.stars} /> : undefined} />
  }
  const surprise = () => {
    const pool = items.filter((i) => !i.lost && distance(i.needs, known) !== 'far')
    const one = pool[Math.floor(Math.random() * pool.length)]
    if (one) go(`musica/${one.id}`)
  }
  const fan = useMemo(() => [...Map.groupBy([...shelves.near, ...shelves.step], (i) => i.style)].filter(([s]) => s !== 'infantil').map(([, l]) => l[0]!).slice(0, 4), [shelves])
  const mine = items.filter((i) => i.own)

  return (
    <div className="songs">
      <header className="songs-head field-band bleed">
        <InstrumentPicker />
        <h1>Músicas</h1>
        <p role="status">{broken ? 'Sem internet, mostro as que já vêm no app.' : listed ? `${count(items.length)} prontas para tocar ${INSTRUMENTS[inst.id].on}` : 'Abrindo o acervo'}</p>
        <div className="songs-find">
          <label className="search"><Icon name="search" /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Título, autor ou artista" aria-label="Buscar música" /></label>
          <button className="primary" onClick={() => go('adicionar')}><Icon name="plus" />Adicionar</button>
          <button className="quiet surprise" onClick={surprise}><Icon name="shuffle" />Surpresa</button>
        </div>
        <div className="fan" aria-hidden="true">{fan.map((i) => <SongCover key={i.id} song={i.cover()} />)}</div>
          <div className="views" role="group" aria-label="O que mostrar">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <a key={v} href={`#/musicas${v && `/${v}`}`} aria-current={v === shown ? 'true' : undefined} onClick={() => setQuery('')}>
                {v === 'favoritas' && <Icon name="heart" fill />}{VIEWS[v]}
                {v === 'favoritas' && favorites.list.length > 0 && <small>{favorites.list.length}</small>}
                {v === 'minhas' && mine.length > 0 && <small>{mine.length}</small>}
              </a>
            ))}
          </div>
      </header>
      {broken && <p className="problem">Não consegui baixar o acervo. <button className="link" onClick={retry}>Tentar de novo</button></p>}

      {shown === '' && (
        <>
          <Feature id={goal} why={inst.id === 'gaita' ? 'Música da sua meta' : `Sua meta ${INSTRUMENTS[inst.id].on}`} />
          {favorites.list.length > 0 && <Shelf title="Suas favoritas" more="favoritas"><FavoriteCards limit={SHELF} byId={byId} note={note} /></Shelf>}
          {shelves.near.length > 0 && shelf('Você já consegue tocar', shelves.near)}
          <section>
            <h2>Coleções</h2>
            <ul className="collections">
              {styles.filter((s) => s.id !== 'propria').map(({ id, n }) => (
                <li key={id}>
                  <button className="poster" style={{ '--a': INK[id][0][0], '--b': INK[id][0][1], '--c': INK[id][0][2], '--on': onInk(INK[id][0][0]) } as React.CSSProperties} onClick={() => { setStyle(id); go('musicas/todas') }}>
                    <StyleArt of={id} /><strong>{STYLES[id]}</strong><span>{count(n)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          {shelves.step.length > 0 && shelf('Falta aprender uma técnica', shelves.step)}
          {famous.length > 0 && (
            <section>
              <h2>Famosas, com tablatura em outros sites</h2>
              <Rail label="Famosas">{famous.map((p) => <li key={p.url}><KnownCard song={{ title: p.title, artist: p.artist }} /></li>)}</Rail>
            </section>
          )}
          {masters.length > 0 && (
            <section>
              <h2>Grandes autores</h2>
              <ul className="masters">{masters.map((m) => <li key={m.name}><button onClick={() => setQuery(m.name.replace('’', ''))}><strong>{m.name}</strong><small>{count(m.n)}</small></button></li>)}</ul>
            </section>
          )}
          <button className="primary see-all" onClick={() => { setStyle(null); go('musicas/todas') }}>Ver todas as {count(items.length)}</button>
        </>
      )}

      {shown === 'favoritas' && (
        <section>
          <h2>Favoritas <small>{favorites.list.length}</small></h2>
          {favorites.list.length ? <ul className="record-grid"><FavoriteCards byId={byId} note={note} /></ul> : (
            <Blank title="Guarde aqui o que você quer tocar" text="Toque no coração de qualquer música, pronta ou não. Ela aparece nesta estante.">
              <a className="primary" href="#/musicas">Descobrir músicas</a>
            </Blank>
          )}
        </section>
      )}

      {shown === 'minhas' && (
        <section>
          <h2>Trazidas por você <small>{mine.length}</small></h2>
          {mine.length ? <ul className="record-grid">{mine.map((i) => <li key={i.id}><SongCard item={i} note={note(i)} /></li>)}</ul> : (
            <div className="tray">
              <p>Traga a música que falta. O app adapta para {INSTRUMENTS[inst.id].the} e mostra como tocar.</p>
              <Ways />
            </div>
          )}
        </section>
      )}

      {(shown === 'todas' || shown === 'busca' && (list.length > 0 || style || reach)) && (
        <section>
          <h2>{searching ? 'Prontas para tocar' : 'Todas as músicas'} <small>{count(list.length)}</small></h2>
          {(!searching || list.length > 8 || style || reach) && <div className="filters">
            <div className="chips" role="group" aria-label="Estilo">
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
          {list.length === 0 && (listed || broken) && <p className="hint">Nenhuma música com esses filtros.</p>}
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

function Blank({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return <div className="blank"><h3>{title}</h3><p>{text}</p>{children}</div>
}

/** A música em destaque: a melodia de um lado, o convite do outro. */
function Feature({ id, why }: { id: string; why: string }) {
  const song = songById(id)
  const { open } = useOpenSong()
  const { attempts, instrument: { id: inst } } = useStore()
  return (
    <section className="feature" style={{ '--ground': ground(coverField(song)) } as React.CSSProperties} aria-label={why}>
      <div className="record-art"><SongCover song={song} wide /><Listen id={song.id} title={song.title} /></div>
      <div>
        <p>{why}</p>
        <h2>{song.title}</h2>
        <p>{song.author}</p>
        <div className="actions">
          <button className="primary" onClick={(e) => void open(song.id, e.currentTarget, nextMode(song.id, attempts, inst))}>Treinar</button>
          <button className="quiet" onClick={(e) => void open(song.id, e.currentTarget, 'ver')}><Icon name="eye" />Ver tocando</button>
        </div>
      </div>
    </section>
  )
}

/** Uma figura por estilo, em duas tintas, como carimbo de cartaz. */
function StyleArt({ of }: { of: Style }) {
  return <svg className="style-art" viewBox="0 0 120 120" aria-hidden="true">{ART[of]}</svg>
}
const ring = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i))
const ART: Record<Style, ReactNode> = {
  infantil: <>{ring(4, (i) => <path key={i} d="M60 60V6q44 6 38 54Z" fill={i % 2 ? 'var(--b)' : 'var(--c)'} transform={`rotate(${i * 90} 60 60)`} />)}<circle cx="60" cy="60" r="9" fill="var(--a)" /></>,
  brasileira: <><path d="M60 6 114 60 60 114 6 60Z" fill="var(--c)" /><circle cx="60" cy="60" r="27" fill="var(--b)" /><path d="M33 56q28-9 54 13" stroke="var(--a)" strokeWidth="7" fill="none" /></>,
  folk: <>{ring(12, (i) => <path key={i} d="M60 60 52 4h16Z" fill={i % 2 ? 'var(--b)' : 'var(--c)'} transform={`rotate(${i * 30} 60 60)`} />)}<circle cx="60" cy="60" r="17" fill="var(--a)" /></>,
  classica: <>{ring(5, (i) => <rect key={i} x={10 + i * 21} y={14 + Math.abs(2 - i) * 13} width="14" height={92 - Math.abs(2 - i) * 26} rx="7" fill={i === 2 ? 'var(--c)' : 'var(--b)'} />)}</>,
  celta: <g fill="none" strokeWidth="11">{ring(3, (i) => <circle key={i} cx="60" cy="42" r="28" stroke={i ? 'var(--b)' : 'var(--c)'} transform={`rotate(${i * 120} 60 60)`} />)}</g>,
  blues: <>{ring(4, (i) => <path key={i} d={`M8 ${24 + i * 24}q26-26 52 0t52 0`} stroke={i === 1 ? 'var(--c)' : 'var(--b)'} strokeWidth="11" fill="none" strokeLinecap="round" />)}</>,
  natal: <><path d="M60 6 92 50H76l28 42H16l28-42H28Z" fill="var(--b)" /><rect x="50" y="92" width="20" height="20" fill="var(--c)" /><circle cx="60" cy="60" r="7" fill="var(--c)" /></>,
  hinos: <><path d="M20 112V56a40 40 0 0 1 80 0v56Z" fill="var(--b)" /><path d="M42 112V60a18 18 0 0 1 36 0v52Z" fill="var(--c)" /></>,
  dancas: <>{ring(8, (i) => <ellipse key={i} cx="60" cy="30" rx="13" ry="25" fill={i % 2 ? 'var(--c)' : 'var(--b)'} transform={`rotate(${i * 45} 60 60)`} />)}<circle cx="60" cy="60" r="13" fill="var(--a)" /></>,
  propria: <circle cx="60" cy="60" r="46" fill="var(--b)" />,
}
