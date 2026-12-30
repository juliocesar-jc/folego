import { useCallback, useEffect, useRef, useState } from 'react'
import { getAudio } from '../audio/context.ts'
import { Guide } from '../audio/guide.ts'
import { fitOf } from '../coach/reach.ts'
import type { Song } from '../music/song.ts'
import { setPlaying } from '../playing.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { takeTurn } from '../sounding.ts'
import { useStore } from '../store/store.tsx'

/** Ouve uma música que ainda não foi guardada, como ela vai soar no instrumento. `on` diz qual está tocando. */
export function useHear() {
  const { instrument: inst } = useStore()
  const [on, setOn] = useState('')
  const guide = useRef<Guide | null>(null)
  const asked = useRef('')
  const stop = useCallback(() => {
    asked.current = ''
    guide.current?.pause()
    guide.current = null
    setPlaying(null)
    setOn('')
  }, [])
  const toggle = async (key: string, song: Song) => {
    const same = on === key
    stop()
    if (same) return
    asked.current = key
    const context = await getAudio()
    if (asked.current !== key) return
    const { arrangement } = fitOf(song, inst)
    const g = new Guide(context, arrangement)
    takeTurn(stop)
    guide.current = g
    // Sem acompanhamento: aqui o que importa é reconhecer a melodia.
    g.play(0, arrangement.notes.reduce((n, o) => Math.max(n, o.start + o.beats), 0), song.bpm, false)
    setPlaying({ song, at: () => g.position })
    setOn(key)
  }
  useWakeLock(on !== '')
  useEffect(() => stop, [stop])
  useEffect(() => {
    if (!on) return
    const timer = setInterval(() => guide.current?.done && stop(), 200)
    return () => clearInterval(timer)
  }, [on, stop])
  return { on, toggle, stop }
}
