import { useState } from 'react'
import { loadPacked } from '../library/acervo.ts'
import type { Item } from '../library/items.ts'
import { knownPath } from '../library/known.ts'
import { Listen } from '../player.tsx'
import { go } from '../router.ts'
import { hasVideo, useVideos } from '../library/videos.ts'
import { useStore } from '../store/store.tsx'
import { FavButton } from './FavButton.tsx'
import { Stars } from './Icon.tsx'
import { Sleeve, SongCover, type CoverOf } from './SongCover.tsx'

export interface Note { text: string; mine: boolean; stars: number }

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/** Espera a melodia por um instante antes de trocar de tela: quase sempre ela chega, e a página abre pronta. */
export function useOpenSong() {
  const [busy, setBusy] = useState(false)
  const open = async (id: string, from: Element, mode = '') => {
    setBusy(true)
    await Promise.race([loadPacked([id]).catch(() => undefined), pause(500)])
    setBusy(false)
    go(`musica/${id}${mode && `/${mode}`}`, from)
  }
  return { busy, open }
}

/** Sem autor, vale o livro de onde a melodia veio; o nome do acervo digital não diz nada para quem toca.
    Livro e página ficam na página da música: na lista cabe pouco. */
export const byOf = (i: Pick<Item, 'author' | 'origin'>) => (i.author === 'Tradicional' ? i.origin.replace(/^([^.]+)\. .*, (\d{4}), p\. .+$/, '$1, $2').replace(/(^|\. )Partitura aberta, PDMX$/, '$1Tradicional') : i.author)

/** Disco na prateleira: o vinil sai da capa ao passar o mouse e gira quando toca. */
export function SongCard({ item, note }: { item: Pick<Item, 'id' | 'title' | 'author' | 'origin' | 'cover'>; note: Note }) {
  const { busy, open } = useOpenSong()
  return (
    <article className="record" aria-busy={busy}>
      <div className="record-art"><i className="vinyl" aria-hidden="true" /><SongCover song={item.cover()} /><Listen id={item.id} title={item.title} /></div>
      <button className="record-open" onClick={(e) => void open(item.id, e.currentTarget)}><strong>{item.title}</strong><span>{byOf(item)}</span></button>
      <FavButton song={{ id: item.id, title: item.title, artist: item.author }} />
      {(note.text || note.stars > 0) && <small className={note.mine ? 'mine-note' : ''}>{note.text}{note.stars > 0 && <Stars count={note.stars} />}</small>}
    </article>
  )
}

/** A mesma ideia em uma linha, para as listas compridas. */
export function SongRow({ id, title, by, extra, cover, end }: { id: string; title: string; by: string; extra?: string; cover: CoverOf; end?: React.ReactNode }) {
  const { busy, open } = useOpenSong()
  return (
    <article className="song" aria-busy={busy}>
      <div className="record-art"><SongCover song={cover} size="row" /><Listen id={id} title={title} /></div>
      <button className="record-open" onClick={(e) => void open(id, e.currentTarget)}><strong>{title}</strong><span>{by}</span>{extra && <span>{extra}</span>}</button>
      {end}
      <FavButton song={{ id, title, artist: by }} />
    </article>
  )
}

export interface Named { title: string; artist: string; year?: number; free?: boolean }

/** Música que o app conhece de nome: ainda sem melodia, mas já dá para favoritar. */
export function KnownCard({ song, note }: { song: Named; note?: string }) {
  const { title, artist, year, free } = song
  const { instrument } = useStore()
  const seen = useVideos() && hasVideo({ title, artist }, instrument.id)
  return (
    <article className="record known">
      <div className="record-art"><i className="vinyl" aria-hidden="true" /><Sleeve title={title} artist={artist} /></div>
      <button className="record-open" onClick={(e) => go(knownPath({ title, artist, ...(year ? { year } : {}), ...(free ? { free } : {}) }), e.currentTarget)}><strong>{title}</strong><span>{artist}</span></button>
      <FavButton song={song} />
      {(note || seen) && <small>{note ?? 'Com vídeo para ouvir'}</small>}
    </article>
  )
}
