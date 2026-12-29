import { useEffect, useMemo, useState } from 'react'
import { FavButton } from '../components/FavButton.tsx'
import { Icon } from '../components/Icon.tsx'
import { byOf, SongRow } from '../components/SongCard.tsx'
import { Sleeve } from '../components/SongCover.tsx'
import type { InstrumentId } from '../music/instrument.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'
import type { Item } from './items.ts'
import { knownPath, loadIndex, sameSong, searchIndex, searchWorld, type Known } from './known.ts'
import { outsideLinks } from './outside.ts'
import { searchPages, type TabPage } from './pages.ts'
import { hasVideo, useVideos } from './videos.ts'

const PAGE = 8
/** `tab`: já sabemos de uma tablatura em outro site. */
type Hit = Known & { tab?: boolean }

const surname = (s = '') => s.replace(/ \(.*$/, '').split(' ').at(-1) ?? ''
const same = (a: Known, b: Known) => sameSong(a.title, b.title) && (!a.artist || !b.artist || sameSong(a.artist, b.artist) || sameSong(a.artist, b.author ?? '') || sameSong(a.author ?? '', b.artist))
/** A versão livre desta música já está na lista de prontas. */
const isReady = (k: Known, ready: Item[]) => ready.some((i) => sameSong(i.title, k.title) && (k.free || /^(an[oô]nim|tradici|traditional)/i.test(k.artist) || [k.artist, k.author].some((n) => n && sameSong(surname(n), surname(i.author)))))

function KnownRow({ song }: { song: Hit }) {
  const by = song.author && song.author !== song.artist ? `${song.artist || song.author}${song.artist ? `. De ${song.author}` : ''}` : song.artist
  const { instrument } = useStore()
  const heard = useVideos() && hasVideo(song, instrument.id)
  const about = [heard ? 'Ouça no YouTube' : '', song.free ? 'Domínio público' : 'Faltam as notas'].filter(Boolean).join('. ')
  return (
    <li>
      <article className="song">
        <div className="record-art"><Sleeve title={song.title} artist={song.artist} size="row" /></div>
        <button className="record-open" onClick={(e) => go(knownPath(song), e.currentTarget)}>
          <strong>{song.title}</strong>{by && <span>{by}</span>}<span>{about}</span>
        </button>
        <FavButton song={song} />
      </article>
    </li>
  )
}

interface Props {
  query: string
  inst: InstrumentId
  /** O que a busca já achou pronto para tocar. */
  ready: Item[]
  pages: TabPage[]
  near: Item[]
}

/** O que existe no mundo e ainda não está pronto para tocar no app: uma lista só, sem repetir o que já apareceu. */
export function WorldResults({ query, inst, ready, pages, near }: Props) {
  const text = query.trim()
  const [index, setIndex] = useState<{ for: string; songs: Known[] } | 'broken' | null>(null)
  const [live, setLive] = useState<{ for: string; songs: Known[] | 'busy' | 'failed' } | null>(null)
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    setShown(PAGE)
    if (text.length < 2) return
    let on = true
    const id = setTimeout(() => {
      loadIndex().then((all) => on && setIndex({ for: text, songs: searchIndex(all, text) }), () => on && setIndex('broken'))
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

  const waiting = index === null || (index !== 'broken' && index.for !== text)
  const world = live?.for === text ? live.songs : null
  const songs = useMemo(() => {
    const elsewhere: Hit[] = searchPages(pages, text, 12).map((p) => ({ title: p.title, artist: p.artist, tab: true }))
    const out: Hit[] = []
    for (const k of [...(index && index !== 'broken' && index.for === text ? index.songs : []), ...elsewhere, ...(Array.isArray(world) ? world : [])] as Hit[]) {
      const twin = out.find((o) => same(o, k))
      if (twin) twin.tab ||= k.tab ?? false
      else if (!isReady(k, ready)) out.push({ ...k })
    }
    return out
  }, [index, pages, text, world, ready])

  if (!text) return null
  const said = text.length > 40 ? `${text.slice(0, 38)}…` : text
  return (
    <>
      <section className="world">
        <h2>{ready.length ? 'Outras músicas' : waiting ? `Procurando “${said}”` : songs.length ? (songs.length === 1 ? 'Achei esta' : 'Achei estas') : `Ainda não tenho “${said}”`}</h2>
        {songs.length > 0 && <p className="hint">Escolha uma: mostro como trazer as notas e ver {inst === 'gaita' ? 'a gaita' : inst === 'flauta' ? 'a flauta' : 'a escaleta'} tocando.</p>}
        <ul className="song-list">{songs.slice(0, shown).map((s, i) => <KnownRow key={`${i}|${s.title}`} song={s} />)}</ul>
        {songs.length > shown && <button className="link" onClick={() => setShown(songs.length)}>Ver mais {songs.length - shown}</button>}
        {!waiting && index === 'broken' && <p className="problem" role="status">Não consegui abrir o índice de músicas. Confira a internet e tente de novo.</p>}
        {!waiting && index !== 'broken' && !songs.length && !world && <p>{ready.length ? 'Nenhuma outra com esse nome no meu índice.' : 'Também não está no meu índice.'} A busca ao vivo procura em um acervo bem maior.</p>}
        <p role="status" className="hint">
          {world === 'busy' ? 'Procurando no MusicBrainz. Pode levar alguns segundos.' : world === 'failed' ? 'O MusicBrainz está ocupado agora. Tente de novo daqui a pouco.' : Array.isArray(world) && !world.length ? 'O MusicBrainz também não encontrou.' : ''}
        </p>
        {!waiting && (
          <div className="actions">
            {!Array.isArray(world) && <button className="quiet" disabled={world === 'busy'} onClick={() => setLive({ for: text, songs: 'busy' })}><Icon name="world" />Buscar ao vivo</button>}
            <button className="quiet" onClick={() => go(knownPath({ title: text, artist: '' }))}>Trazer “{said}” eu mesmo</button>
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
      {!ready.length && near.length > 0 && (
        <section className="meanwhile">
          <h2>Enquanto isso, prontas e ao seu alcance</h2>
          <ul className="song-list">{near.map((s) => <li key={s.id}><SongRow id={s.id} title={s.title} by={byOf(s)} cover={s.cover()} /></li>)}</ul>
        </section>
      )}
    </>
  )
}
