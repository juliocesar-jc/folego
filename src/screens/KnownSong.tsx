import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon.tsx'
import { Sleeve, sleeveField, SongCover } from '../components/SongCover.tsx'
import { allSongs } from '../content/songs.ts'
import { sameSong, type Known } from '../library/known.ts'
import { outsideLinks } from '../library/outside.ts'
import { INSTRUMENTS } from '../music/instrument.ts'
import { loadPages, pagesFor, type TabPage } from '../library/pages.ts'
import { back, go } from '../router.ts'
import { ground } from './SongPage.tsx'
import { useStore } from '../store/store.tsx'

const WAYS: { how: string; name: string; text: string }[] = [
  { how: 'colar', name: 'Colar tablatura', text: 'Copie do site e cole aqui. Depois você bate o ritmo.' },
  { how: 'arquivo', name: 'Abrir arquivo', text: 'MIDI, MusicXML ou ABC. Já vem com o ritmo.' },
  { how: 'foto', name: 'Fotografar partitura', text: 'De um método ou folha impressa que você tenha.' },
  { how: 'microfone', name: 'Tirar de ouvido', text: 'Você toca, eu anoto as notas.' },
]

/** Uma música que existe, mas cujas notas não vêm no app: onde achar e como trazer. */
export function KnownSong({ title, artist, year, free }: Known) {
  const { instrument: inst, settings, set, songs } = useStore()
  const [pages, setPages] = useState<TabPage[]>([])
  useEffect(() => {
    loadPages().then((all) => setPages(pagesFor(all, title, artist)), () => {})
  }, [title, artist])
  const mine = [...songs, ...allSongs().filter((s) => !s.own)].filter((s) => sameSong(s.title, title)).slice(0, 3)
  const wished = settings.wishes.some((w) => sameSong(w.title, title) && w.artist === artist)
  const wish = () => set({
    wishes: wished ? settings.wishes.filter((w) => !(sameSong(w.title, title) && w.artist === artist)) : [{ title, artist, ...(year ? { year } : {}), ...(free ? { free } : {}) }, ...settings.wishes].slice(0, 100),
  })
  const about = `${encodeURIComponent(title)}/${encodeURIComponent(artist || '-')}`
  return (
    <main className="page song-page">
      <header className="song-hero" style={{ '--ground': ground(sleeveField(title)) } as React.CSSProperties}>
        <button className="round" aria-label="Voltar" onClick={back}><Icon name="back" /></button>
        <Sleeve title={title} />
        <div>
          <h1>{title}</h1>
          <p>{[artist, year].filter(Boolean).join(', ') || 'Artista não informado'}</p>
          <button className="quiet" aria-pressed={wished} onClick={wish}><Icon name="star" fill={wished} />{wished ? 'Na sua lista' : 'Quero aprender'}</button>
        </div>
      </header>
      {mine.length > 0 && (
        <section className="card tint">
          <h2>Você já pode tocar</h2>
          <ul className="song-list">
            {mine.map((s) => <li key={s.id}><button className="song" onClick={() => go(`musica/${s.id}`)}><SongCover song={s} /><span><strong>{s.title}</strong><span>{s.own ? 'Adicionada por você' : s.author}</span></span></button></li>)}
          </ul>
        </section>
      )}
      <section className="card">
        <h2><span className="step-mark" aria-hidden="true">1</span>Ache as notas</h2>
        <p>{free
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
      <section className="card">
        <h2><span className="step-mark" aria-hidden="true">2</span>Traga para cá</h2>
        <p>O app adapta para {INSTRUMENTS[inst.id].the}, mostra o nível e ouve você tocar. A música fica só com você.</p>
        <div className="tiles">
          {WAYS.map((w) => <button key={w.how} className="option" onClick={() => go(`adicionar/${w.how}/${about}`)}><strong>{w.name}</strong><span>{w.text}</span></button>)}
        </div>
      </section>
    </main>
  )
}
