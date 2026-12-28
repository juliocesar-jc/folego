import { useCallback, useEffect, useRef, useState } from 'react'
import { getAudio } from '../audio/context.ts'
import { Guide } from '../audio/guide.ts'
import type { Arrangement } from '../music/arrange.ts'
import type { Song } from '../music/song.ts'
import { usePlayer } from '../player.tsx'
import { setPlaying as announce } from '../playing.ts'

/** Ouve só um trecho da música, no andamento dela. Trocar de trecho ou sair da página para o som. */
export function useExcerpt(song: Song, arrangement: Arrangement, part: [number, number] | null) {
  const [playing, setPlaying] = useState(false)
  const guide = useRef<Guide | null>(null)
  const player = usePlayer()
  const [from, to] = part ?? [0, 0]

  const stop = useCallback(() => {
    if (!guide.current) return
    guide.current.pause()
    guide.current = null
    announce(null)
    setPlaying(false)
  }, [])
  useEffect(() => stop, [stop, from, to, arrangement])
  // O botão da capa toca a música inteira: um som de cada vez.
  useEffect(() => { if (player.playing) stop() }, [player.playing, stop])
  useEffect(() => {
    const hide = () => document.visibilityState === 'hidden' && stop()
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [stop])
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      if (guide.current?.done) return stop()
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [playing, stop])

  const toggle = async () => {
    if (playing) return stop()
    player.close()
    const context = await getAudio()
    guide.current?.pause()
    const g = new Guide(context, { ...arrangement, ...(song.pulse ? { pulse: song.pulse } : {}) })
    guide.current = g
    g.play(from * song.beatsPerBar, to * song.beatsPerBar, song.bpm, true)
    announce({ song, at: () => g.position })
    setPlaying(true)
  }
  return { playing, toggle: () => void toggle() }
}
