import { useMemo } from 'react'
import { songReport } from '../coach/progress.ts'
import { Icon, Stars } from '../components/Icon.tsx'
import { useRoom } from '../components/room.ts'
import { byOf, SongRow } from '../components/SongCard.tsx'
import { SongCover } from '../components/SongCover.tsx'
import type { Journey } from '../content/journeys.ts'
import { artOf } from '../library/artwork.ts'
import { readyItems } from '../library/items.ts'
import { INSTRUMENTS } from '../music/instrument.ts'
import { usePlayer } from '../player.tsx'
import { back, go } from '../router.ts'
import { useStore } from '../store/store.tsx'
import { itemsOf, useCollection } from './collection.ts'

/** Um roteiro: as músicas em ordem, da mais fácil à mais difícil, e a próxima já no botão. */
export function JourneyPage({ journey }: { journey: Journey }) {
  const { attempts, songs: own, instrument: inst } = useStore()
  const { listed } = useCollection()
  const { playAll } = usePlayer()
  const byId = useMemo(() => new Map([...readyItems(inst), ...(listed ? itemsOf(listed, inst) : [])].map((i) => [i.id, i])), [inst, listed, own])
  const songs = journey.songs.map((id) => byId.get(id)).filter((i) => !!i)
  const stars = (id: string) => songReport(id, attempts, inst.id).stars
  const done = songs.filter((i) => stars(i.id) > 0).length
  const next = songs.find((i) => !stars(i.id)) ?? songs[0]
  const { ground } = artOf(songs[0]?.cover() ?? { id: journey.id, title: journey.name, style: 'classica' })
  useRoom(ground)
  if (!next) return <main className="page fetching" aria-busy="true"><p role="status">Abrindo o roteiro</p></main>
  return (
    <main className="page song-page">
      <header className="song-hero journey-hero" style={{ '--ground': ground } as React.CSSProperties}>
        <button className="round" aria-label="Voltar" onClick={back}><Icon name="back" /></button>
        <div className="journey-stack" aria-hidden="true">{songs.slice(0, 4).map((i) => <SongCover key={i.id} song={i.cover()} size="big" />)}</div>
        <div>
          <h1>{journey.name}</h1>
          <p>{journey.text}</p>
          <p>{done ? `${done} de ${songs.length} aprendidas ${INSTRUMENTS[inst.id].on}` : `${songs.length} músicas, da mais fácil à mais difícil`}</p>
          <div className="actions"><button className="primary" onClick={() => go(`musica/${next.id}`)}><Icon name="play" fill />{done ? 'Continuar' : 'Começar'}<span className="unseen"> com {next.title}</span></button>
            <button className="quiet" onClick={() => playAll(songs.map((i) => i.id))}><Icon name="ear" />Ouvir tudo</button></div>
        </div>
      </header>
      <ol className="song-list numbered">
        {songs.map((i) => <li key={i.id}><SongRow id={i.id} title={i.title} by={byOf(i)} extra={`Nível ${i.level}`} cover={i.cover()} end={stars(i.id) > 0 ? <Stars count={stars(i.id)} /> : undefined} /></li>)}
      </ol>
    </main>
  )
}
