import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon.tsx'
import { Sleeve, SongCover } from '../components/SongCover.tsx'
import type { InstrumentId } from '../music/instrument.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'
import { knownPath, loadIndex, searchIndex, searchWorld, type Known } from './known.ts'
import type { Item } from './items.ts'
import { outsideLinks } from './outside.ts'

const PAGE = 8

function KnownRow({ song }: { song: Known }) {
  const by = song.author && song.author !== song.artist ? `${song.artist || song.author}${song.artist ? `. De ${song.author}` : ''}` : song.artist
  return (
    <li>
      <button className="song" onClick={() => go(knownPath(song))}>
        <Sleeve title={song.title} />
        <span><strong>{song.title}</strong><span>{[by, song.year].filter(Boolean).join(', ')}</span>{song.free && <small className="tag">Domínio público</small>}</span>
      </button>
    </li>
  )
}

/** O que a pessoa marcou para aprender e ainda não trouxe. */
export function WishList() {
  const { settings: { wishes } } = useStore()
  if (!wishes.length) return null
  return (
    <section>
      <h2>Quero aprender <small>{wishes.length}</small></h2>
      <p className="hint">Falta trazer as notas</p>
      <ul className="song-list">{wishes.map((w) => <KnownRow key={`${w.title}|${w.artist}`} song={w} />)}</ul>
    </section>
  )
}

/** Procura no índice de músicas do mundo o que não está pronto para tocar no app. */
export function WorldResults({ query, inst, found, near }: { query: string; inst: InstrumentId; found: number; near: Item[] }) {
  const text = query.trim()
  const [list, setList] = useState<{ for: string; songs: Known[] } | 'broken' | null>(null)
  const [live, setLive] = useState<{ for: string; songs: Known[] | 'busy' | 'failed' } | null>(null)
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    setShown(PAGE)
    if (text.length < 2) return
    let on = true
    const id = setTimeout(() => {
      loadIndex().then((index) => on && setList({ for: text, songs: searchIndex(index, text) }), () => on && setList('broken'))
    }, 180)
    return () => {
      on = false
      clearTimeout(id)
    }
  }, [text])
  useEffect(() => {
    if (live?.songs !== 'busy') return
    const stop = new AbortController()
    searchWorld(live.for, stop.signal).then((songs) => setLive({ for: live.for, songs }), () => stop.signal.aborted || setLive({ for: live.for, songs: 'failed' }))
    return () => stop.abort()
  }, [live])

  if (!text) return null
  const songs = list && list !== 'broken' ? list.songs : []
  const waiting = list === null || (list !== 'broken' && list.for !== text)
  const world = live?.for === text ? live.songs : null
  return (
    <>
      <section className="world">
        <h2>{found ? 'Outras músicas' : `Ainda não tenho “${text}” pronta para tocar`}</h2>
        {songs.length > 0 && <p className="hint">Escolha uma: mostro onde achar as notas e trago para o treino</p>}
        <ul className="song-list">{songs.slice(0, shown).map((s, i) => <KnownRow key={`${i}|${s.title}`} song={s} />)}</ul>
        {songs.length > shown && <button className="link" onClick={() => setShown(songs.length)}>Ver mais {songs.length - shown}</button>}
        {!waiting && list === 'broken' && <p className="problem" role="status">Não consegui abrir o índice de músicas. Confira a internet e tente de novo.</p>}
        {!waiting && list !== 'broken' && songs.length === 0 && <p>Também não está no meu índice. A busca ao vivo procura em um acervo bem maior.</p>}
        {Array.isArray(world) && world.length > 0 && (
          <>
            <h3>Da busca ao vivo</h3>
            <ul className="song-list">{world.map((s) => <KnownRow key={`${s.title}|${s.artist}`} song={s} />)}</ul>
          </>
        )}
        <p role="status" className="hint">
          {world === 'busy' ? 'Procurando no MusicBrainz. Pode levar alguns segundos.' : world === 'failed' ? 'O MusicBrainz está ocupado agora. Tente de novo daqui a pouco.' : Array.isArray(world) && !world.length ? 'O MusicBrainz também não encontrou.' : ''}
        </p>
        {!waiting && !Array.isArray(world) && (
          <div className="actions">
            <button className="quiet" disabled={world === 'busy'} onClick={() => setLive({ for: text, songs: 'busy' })}><Icon name="world" />Não é nenhuma destas? Buscar ao vivo</button>
            <button className="quiet" onClick={() => go(knownPath({ title: text, artist: '' }))}>Usar “{text}” assim mesmo</button>
          </div>
        )}
      </section>
      <details className="card">
        <summary>Procurar direto em outros sites</summary>
        <p>Eles abrem fora do app. Achou uma tablatura ou um arquivo? Traga em Adicionar.</p>
        <div className="actions">
          {outsideLinks(text, inst).map((l) => <a key={l.name} className="quiet" target="_blank" rel="noreferrer" href={l.url}>{l.name}<Icon name="out" /></a>)}
        </div>
      </details>
      {!found && near.length > 0 && (
        <section>
          <h2>Enquanto isso, prontas e ao seu alcance</h2>
          <ul className="song-list">
            {near.map((s) => <li key={s.id}><button className="song" onClick={() => go(`musica/${s.id}`)}><SongCover song={s.cover()} /><span><strong>{s.title}</strong><span>{s.origin}</span></span></button></li>)}
          </ul>
        </section>
      )}
    </>
  )
}
