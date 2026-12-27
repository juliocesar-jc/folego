import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { goalOf } from '../coach/plan.ts'
import { songReport } from '../coach/progress.ts'
import { distance, knownSkills, type Distance } from '../coach/reach.ts'
import { Icon, Stars } from '../components/Icon.tsx'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { Roll } from '../components/Roll.tsx'
import { Sleeve, SongCover } from '../components/SongCover.tsx'
import { SKILLS } from '../content/lessons.ts'
import { loadAcervo, type Listed } from '../library/acervo.ts'
import { packedItems, pick, readyItems, type Item, type Sort } from '../library/items.ts'
import { knownPath } from '../library/known.ts'
import { loadPages, searchPages, showcase, type TabPage } from '../library/pages.ts'
import { WorldResults, WishList } from '../library/World.tsx'
import { INSTRUMENTS } from '../music/instrument.ts'
import { STYLES, type Style } from '../music/song.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'

const REACH: Record<Distance, string> = { near: 'Já consigo tocar', step: 'Falta uma técnica', far: 'Mais difíceis' }
const SORTS: Record<Sort, string> = { known: 'Mais conhecidas', easy: 'Mais fáceis', title: 'Título' }
const SHELF = 16
const count = (n: number) => n.toLocaleString('pt-BR')
const keep = { query: '', style: null as Style | null, reach: null as Distance | null, sort: 'known' as Sort }

/** O que a página já filtrou volta quando a pessoa sai de uma música e retorna à lista. */
function useKept<K extends keyof typeof keep>(key: K) {
  const [value, set] = useState<(typeof keep)[K]>(keep[key])
  return [value, (v: (typeof keep)[K]) => { keep[key] = v; set(v) }] as const
}

export function Songs() {
  const { attempts, coach, songs: own, instrument: inst } = useStore()
  const [query, setQuery] = useKept('query')
  const [style, setStyle] = useKept('style')
  const [reach, setReach] = useKept('reach')
  const [sort, setSort] = useKept('sort')
  const [acervo, setAcervo] = useState<Listed[] | 'broken' | null>(null)
  const [pages, setPages] = useState<TabPage[]>([])
  const goal = goalOf(coach)
  const typed = useDeferredValue(query)

  const bring = () => {
    setAcervo(null)
    loadAcervo().then(setAcervo, () => setAcervo('broken'))
  }
  useEffect(() => {
    bring()
    loadPages().then(setPages, () => {})
  }, [])

  const known = useMemo(() => knownSkills(attempts), [attempts])
  // `own` entra porque muda o que o app já tem pronto.
  const items = useMemo(() => [...readyItems(inst), ...(Array.isArray(acervo) ? packedItems(acervo, inst) : [])], [inst, acervo, own])
  const list = useMemo(() => pick(items, { query: typed, style, reach, sort }, known), [items, typed, style, reach, sort, known])
  const shelves = useMemo(() => {
    const of = (d: Distance) => items.filter((i) => !i.lost && distance(i.needs, known) === d).slice(0, SHELF)
    return { near: of('near'), step: of('step') }
  }, [items, known])
  const famous = useMemo(() => showcase(pages, 60), [pages])
  const elsewhere = useMemo(() => searchPages(pages, typed, 12), [pages, typed])
  const styles = (Object.keys(STYLES) as Style[]).filter((s) => s !== 'propria' || own.length > 0)
  const searching = typed.trim() !== ''
  const idle = !searching && !style && !reach

  const note = (i: Item) => {
    const r = songReport(i.id, attempts, inst.id)
    const missing = i.needs.filter((n) => !known.has(n)).map((n) => SKILLS[n].name.toLowerCase())
    const text = i.id === goal ? 'Música da meta' : r.record !== null ? `Recorde ${r.record}` : i.lost ? `${i.lost} notas fora do alcance` : missing.length ? `Pede ${missing.slice(0, 2).join(' e ')}` : ''
    return { text, mine: i.id === goal || r.record !== null, stars: r.stars }
  }
  const by = (i: Item) => (i.author === 'Tradicional' ? i.origin : i.author)
  const shelf = (list: Item[]) => (
    <ul className="shelf">
      {list.map((i) => {
        const n = note(i)
        return (
          <li key={i.id}>
            <button className="record" onClick={() => go(`musica/${i.id}`)}>
              <SongCover song={i.cover()} />
              <strong>{i.title}</strong>
              <span>{by(i)}</span>
              <small className={n.mine ? 'mine-note' : ''}>{n.text}{n.stars > 0 && <Stars count={n.stars} />}</small>
            </button>
          </li>
        )
      })}
    </ul>
  )

  return (
    <div className="songs">
      <header className="songs-head field-band bleed">
        <InstrumentPicker />
        <h1>Músicas</h1>
        <p role="status">{Array.isArray(acervo) ? `${count(items.length)} prontas para tocar ${INSTRUMENTS[inst.id].on}.` : acervo === 'broken' ? 'Sem internet, mostro as que já vêm no app.' : 'Abrindo o acervo.'}</p>
        <div className="songs-find">
          <label className="search"><Icon name="search" /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Título, autor ou artista" aria-label="Buscar música" /></label>
          <button className="primary" onClick={() => go('adicionar')}><Icon name="plus" />Adicionar</button>
        </div>
      </header>
      {acervo === 'broken' && <p className="problem">Não consegui baixar o acervo. <button className="link" onClick={bring}>Tentar de novo</button></p>}

      {idle && (
        <>
          {shelves.near.length > 0 && <section><h2>Você já consegue tocar</h2>{shelf(shelves.near)}</section>}
          {shelves.step.length > 0 && <section><h2>Falta aprender uma técnica</h2>{shelf(shelves.step)}</section>}
          <WishList />
          {famous.length > 0 && (
            <section>
              <h2>Famosas, com tablatura em outros sites</h2>
              <ul className="shelf">
                {famous.map((p) => (
                  <li key={p.url}>
                    <button className="record" onClick={() => go(knownPath(p))}><Sleeve title={p.title} /><strong>{p.title}</strong><span>{p.artist}</span></button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section>
        <h2>{searching ? 'Prontas para tocar' : 'Todas as músicas'} <small>{count(list.length)}</small></h2>
        <div className="filters">
          <div className="chips" role="group" aria-label="Estilo">
            <button className="chip-button" aria-pressed={!style} onClick={() => setStyle(null)}>Todos</button>
            {styles.map((s) => <button key={s} className="chip-button" aria-pressed={style === s} onClick={() => setStyle(style === s ? null : s)}>{STYLES[s]}</button>)}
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
        </div>
        {list.length === 0 && acervo !== null && <p className="hint">{searching ? 'Nenhuma pronta com esse nome. Veja abaixo onde achar.' : 'Nenhuma música com esses filtros.'}</p>}
        <Roll items={list} label="Músicas">
          {(i) => {
            const n = note(i)
            return (
              <button className="song" onClick={() => go(`musica/${i.id}`)}>
                <SongCover song={i.cover()} />
                <span><strong>{i.title}</strong><span>{by(i)}</span><span>{n.text || STYLES[i.style]}</span></span>
                {n.stars > 0 ? <Stars count={n.stars} /> : <span className="level-tag">Nível {i.level}</span>}
              </button>
            )
          }}
        </Roll>
      </section>
      {elsewhere.length > 0 && (
        <section>
          <h2>Com tablatura em outros sites</h2>
          <ul className="shelf">
            {elsewhere.map((p) => <li key={p.url}><button className="record" onClick={() => go(knownPath(p))}><Sleeve title={p.title} /><strong>{p.title}</strong><span>{p.artist || p.site}</span></button></li>)}
          </ul>
        </section>
      )}
      <WorldResults query={typed} inst={inst.id} found={list.length} near={shelves.near.slice(0, 4)} />
    </div>
  )
}
