import { useCallback, useEffect, useState } from 'react'
import { findSong } from '../content/songs.ts'
import { loadPacked } from '../library/acervo.ts'
import type { Song } from '../music/song.ts'
import { db, type Recording } from '../store/db.ts'
import { BeforeAfter } from './BeforeAfter.tsx'

interface Group { id: string; song: Song | undefined; list: Recording[] }

/** Música apagada: a gravação continua existindo, só não se sabe mais o tamanho dela. */
const LOST = { title: 'Música apagada', beatsPerBar: 4, bpm: 90, beats: 9999 } as Song

/** As gravações deste aparelho. Com `song`, só as dela; sem, todas, separadas por música. */
export function Recordings({ song }: { song?: string }) {
  const [groups, setGroups] = useState<Group[]>([])
  const load = useCallback(async () => {
    const rows = await (song ? db.recordings.where('song').equals(song).toArray() : db.recordings.toArray())
    const ids = [...new Set(rows.toSorted((a, b) => b.at - a.at).map((r) => r.song))]
    // As melodias do acervo chegam sob demanda, e sem internet pode faltar alguma.
    await loadPacked(ids.filter((id) => !findSong(id))).catch(() => undefined)
    setGroups(ids.map((id) => ({ id, song: findSong(id), list: rows.filter((r) => r.song === id).toSorted((a, b) => a.at - b.at) })))
  }, [song])
  useEffect(() => void load().catch(() => setGroups([])), [load])
  const remove = (r: Recording) => void db.recordings.delete(r.id).then(load)

  if (!groups.length) return null
  const only = groups.length === 1 ? groups[0]! : null
  const compared = groups.some((g) => g.list.length > 1)
  return (
    <section className="panel recorded">
      <div className="recorded-head">
        <h2>{only && compared ? 'Antes e depois' : groups.length === 1 && only!.list.length === 1 ? 'Sua gravação' : 'Suas gravações'}</h2>
        <p>{compared ? 'Troque de uma para outra no meio da frase: a música não para. Tudo fica só neste aparelho.' : 'Grave de novo daqui a uns dias, e as duas tocam lado a lado. Fica só neste aparelho.'}</p>
      </div>
      {groups.map((g) => (song || only
        ? <BeforeAfter key={g.id} song={g.song ?? LOST} list={g.list} onRemove={remove} />
        : <Folded key={g.id} group={g} onRemove={remove} />))}
    </section>
  )
}

/** Uma música por vez aberta: decodificar todas as gravações de uma vez pesaria no celular. */
function Folded({ group: { id, song, list }, onRemove }: { group: Group; onRemove: (r: Recording) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="folded" onToggle={(e) => e.currentTarget === e.target && setOpen(e.currentTarget.open)}>
      <summary><strong>{song?.title ?? LOST.title}</strong> <span>{list.length === 1 ? '1 gravação' : `${list.length} gravações`}</span></summary>
      {open && <>{song && <a className="link" href={`#/musica/${id}`}>Abrir a música</a>}<BeforeAfter song={song ?? LOST} list={list} onRemove={onRemove} /></>}
    </details>
  )
}
