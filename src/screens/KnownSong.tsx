import { useEffect, useState } from 'react'
import { FavButton } from '../components/FavButton.tsx'
import { Icon } from '../components/Icon.tsx'
import { Sleeve, sleeveField, SongCover } from '../components/SongCover.tsx'
import { Ways } from '../components/Ways.tsx'
import { sameSong, type Known } from '../library/known.ts'
import { findPlayable, type Playable } from '../library/match.ts'
import { outsideLinks } from '../library/outside.ts'
import { INSTRUMENTS } from '../music/instrument.ts'
import { loadPages, pagesFor, type TabPage } from '../library/pages.ts'
import { back, go } from '../router.ts'
import { ground } from './SongPage.tsx'
import { useStore } from '../store/store.tsx'

/** Uma música que existe, mas cujas notas não vêm no app: onde achar e como trazer. */
export function KnownSong({ title, artist, year, free }: Known) {
  const { instrument: inst, songs } = useStore()
  const [pages, setPages] = useState<TabPage[]>([])
  useEffect(() => {
    loadPages().then((all) => setPages(pagesFor(all, title, artist)), () => {})
  }, [title, artist])
  const [ready, setReady] = useState<Playable[]>([])
  useEffect(() => {
    let on = true
    findPlayable({ title, artist, ...(year ? { year } : {}), ...(free ? { free } : {}) }).then((list) => on && setReady(list.slice(0, 4)), () => {})
    return () => { on = false }
  }, [title, artist, year, free])
  const own = songs.filter((s) => sameSong(s.title, title) && (!artist || !s.author || s.author === 'Autor não informado' || sameSong(s.author, artist))).slice(0, 3)
  const best = own[0]?.id ?? ready[0]?.id
  const about = `${encodeURIComponent(title)}/${encodeURIComponent(artist || '-')}`
  return (
    <main className="page song-page">
      <header className="song-hero" style={{ '--ground': ground(sleeveField(title)) } as React.CSSProperties}>
        <button className="round" aria-label="Voltar" onClick={back}><Icon name="back" /></button>
        <div className="record-art"><i className="vinyl" aria-hidden="true" /><Sleeve title={title} /></div>
        <div>
          <h1>{title}</h1>
          <p>{[artist, year].filter(Boolean).join(', ') || 'Artista não informado'}</p>
          <div className="actions">
            {best
              ? <button className="primary" onClick={() => go(`musica/${best}/ver`)}><Icon name="eye" />Ver tocando</button>
              : <button className="primary" onClick={() => go(`adicionar/cantar/${about}`)}><Icon name="mic" />Cantar e ver tocando</button>}
            <FavButton wide song={{ title, artist, ...(year ? { year } : {}), ...(free ? { free } : {}) }} />
          </div>
        </div>
      </header>
      {best && (
        <section className="card tint">
          <h2>Pronta para tocar</h2>
          <ul className="song-list">
            {own.map((s) => <li key={s.id}><button className="song" onClick={() => go(`musica/${s.id}`)}><SongCover song={s} /><span><strong>{s.title}</strong><span>Adicionada por você</span></span></button></li>)}
            {ready.map((s) => <li key={s.id}><button className="song" onClick={() => go(`musica/${s.id}`)}><Sleeve title={s.title} /><span><strong>{s.title}</strong><span>{[s.author, s.origin].filter(Boolean).join('. ')}</span></span></button></li>)}
          </ul>
        </section>
      )}
      <section className="card tray">
        <h2>{best ? 'Trazer outra versão' : 'Traga a música para cá'}</h2>
        <p>O app adapta para {INSTRUMENTS[inst.id].the}, mostra como tocar e ouve você treinar. Fica só com você.</p>
        <Ways about={about} />
      </section>
      <section className="card">
        <h2>Onde achar as notas</h2>
        <p>{free || ready.length > 0
          ? 'O autor está em domínio público, então é comum achar a partitura de graça e dentro da lei.'
          : 'As notas desta música pertencem aos autores, por isso não vêm no app. Estes sites costumam ter tablatura, partitura ou MIDI.'}</p>
        {pages.length > 0 && (
          <div className="pages">
            {pages.map((p) => (
              <a key={p.url} target="_blank" rel="noreferrer" href={p.url}><span><strong>{p.title}</strong>Tablatura de gaita em {p.site}</span><Icon name="out" /></a>
            ))}
          </div>
        )}
        <div className="actions">
          {outsideLinks(`${title} ${artist}`.trim(), inst.id, title).map((l) => <a key={l.name} className="quiet" target="_blank" rel="noreferrer" href={l.url}>{l.name}<Icon name="out" /></a>)}
        </div>
      </section>
    </main>
  )
}
