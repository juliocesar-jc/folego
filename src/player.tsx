import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getAudio } from './audio/context.ts'
import { Guide } from './audio/guide.ts'
import { fitOf } from './coach/reach.ts'
import { FavButton } from './components/FavButton.tsx'
import { Icon } from './components/Icon.tsx'
import { SongCover } from './components/SongCover.tsx'
import { Tip } from './components/Tip.tsx'
import { findSong } from './content/songs.ts'
import { loadPacked } from './library/acervo.ts'
import type { Song } from './music/song.ts'
import { setPlaying as announce } from './playing.ts'
import { go, useRoute } from './router.ts'
import { useStore } from './store/store.tsx'

interface Player {
  /** A música carregada, tocando ou pausada. */
  id: string | null
  playing: boolean
  toggle: (id: string) => void
  close: () => void
}

const PlayerContext = createContext<Player>({ id: null, playing: false, toggle: () => {}, close: () => {} })
export const usePlayer = () => useContext(PlayerContext)

/** Onde dá para ouvir. Nas telas de tocar, o microfone escuta a pessoa: o som do app atrapalharia. */
const HEARD = ['', 'trilha', 'musicas', 'progresso', 'amigos', 'ajustes', 'musica', 'conhecida']

/** Ouve qualquer música da lista sem sair dela. */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const { instrument: inst } = useStore()
  const [page = '', , mode] = useRoute()
  const [song, setSong] = useState<Song | null>(null)
  const [playing, setPlaying] = useState(false)
  const guide = useRef<Guide | null>(null)
  const line = useRef<HTMLElement>(null)
  const asked = useRef('')
  const quiet = !HEARD.includes(page) || !!mode && page === 'musica'

  const stop = useCallback(() => {
    asked.current = ''
    guide.current?.pause()
    setPlaying(false)
  }, [])
  const close = useCallback(() => {
    stop()
    guide.current = null
    setSong(null)
  }, [stop])
  useEffect(() => { if (quiet) close() }, [quiet, close])
  useEffect(() => close, [inst, close])
  useEffect(() => {
    const hide = () => document.visibilityState === 'hidden' && stop()
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [stop])

  const toggle = useCallback(async (id: string) => {
    if (playing && song?.id === id) return stop()
    asked.current = id
    // O som precisa nascer do toque; a melodia pode chegar um instante depois.
    const [context] = await Promise.all([getAudio(), loadPacked([id]).catch(() => undefined)])
    const next = findSong(id)
    if (!next || asked.current !== id) return
    const { arrangement } = fitOf(next, inst)
    const end = arrangement.notes.reduce((n, o) => Math.max(n, o.start + o.beats), 0)
    const from = song?.id === id && guide.current ? guide.current.position : 0
    guide.current?.pause()
    guide.current = new Guide(context, { ...arrangement, ...(next.pulse ? { pulse: next.pulse } : {}) })
    guide.current.play(from >= end - 0.1 ? 0 : from, end, next.bpm, true)
    setSong(next)
    setPlaying(true)
  }, [inst, playing, song, stop])

  useEffect(() => {
    if (!playing || !song) return
    const { notes } = fitOf(song, inst).arrangement
    const end = notes.reduce((n, o) => Math.max(n, o.start + o.beats), 0)
    let frame = 0
    announce({ song, at: () => guide.current?.position ?? 0 })
    const tick = () => {
      const g = guide.current
      if (!g) return
      line.current?.style.setProperty('--at', String(g.position / end))
      if (g.done) return stop()
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(frame)
      announce(null)
    }
  }, [playing, song, inst, stop])

  const value = useMemo(() => ({ id: song?.id ?? null, playing, toggle: (id: string) => void toggle(id), close }), [song, playing, toggle, close])
  return (
    <PlayerContext value={value}>
      {children}
      {song && !quiet && (
        <section className="mini" aria-label="Ouvindo" ref={line}>
          <div className="mini-disc" data-on={playing}><SongCover song={song} /></div>
          <a className="mini-name" href={`#/musica/${song.id}`} onClick={(e) => { e.preventDefault(); go(`musica/${song.id}`) }}><strong>{song.title}</strong><span>{song.author}</span></a>
          <button className="round big" aria-label={playing ? `Pausar ${song.title}` : `Continuar ${song.title}`} onClick={() => value.toggle(song.id)}><Icon name={playing ? 'pause' : 'play'} fill /></button>
          <Tip text="Ver tocando"><button className="round" aria-label={`Ver ${song.title} tocando`} onClick={() => go(`musica/${song.id}/ver`)}><Icon name="eye" /></button></Tip>
          <FavButton song={{ id: song.id, title: song.title, artist: song.author }} />
          <button className="round" aria-label="Fechar" onClick={close}><Icon name="close" /></button>
          <i className="mini-line" aria-hidden="true" />
        </section>
      )}
    </PlayerContext>
  )
}

/** Botão redondo sobre a capa: toca ali mesmo. */
export function Listen({ id, title }: { id: string; title: string }) {
  const { id: now, playing, toggle } = usePlayer()
  const on = now === id && playing
  return <button className="listen" data-on={on} aria-label={on ? `Pausar ${title}` : `Ouvir ${title}`} onClick={() => toggle(id)}><Icon name={on ? 'pause' : 'play'} fill /></button>
}
