import { useCallback, useEffect, useRef, useState } from 'react'
import { getAudio } from '../audio/context.ts'
import { fadeOut, room } from '../audio/room.ts'
import { click, reedNote } from '../audio/synth.ts'
import { takeTurn } from '../sounding.ts'
import { useStore } from '../store/store.tsx'
import { Fader } from './Fader.tsx'

/** Os volumes do aparelho. O metrônomo tem o dele: é o som que mais varia de um fone para outro. */
export function Volumes({ only }: { only?: 'click' }) {
  const { settings: { sound }, set } = useStore()
  return (
    <div className="volumes" role="group" aria-label="Volume">
      {!only && <Fader label="Tudo" value={sound.all} onChange={(all) => set({ sound: { ...sound, all } })} />}
      <Fader label={only ? 'Volume' : 'Metrônomo'} value={sound.click} onChange={(click) => set({ sound: { ...sound, click } })} />
    </div>
  )
}

/** Quatro compassos curtos de metrônomo com melodia, para acertar um contra o outro. */
export function useTrial() {
  const { instrument: inst } = useStore()
  const [playing, setPlaying] = useState(false)
  const now = useRef<(() => void) | null>(null)
  const stop = useCallback(() => now.current?.(), [])
  useEffect(() => stop, [stop])
  const toggle = async () => {
    if (now.current) return stop()
    let live = true
    let end = () => {}
    now.current = () => {
      live = false
      end()
      now.current = null
      setPlaying(false)
    }
    setPlaying(true)
    const pass = takeTurn(now.current)
    end = pass
    const context = await getAudio()
    if (!live) return
    const out = context.createGain()
    out.connect(room(context))
    const base = inst.id === 'escaleta' ? 60 : inst.id === 'flauta' ? 79 : 72
    const first = context.currentTime + 0.1
    // Os cliques entram um a um: o volume escolhido no meio já vale para o próximo.
    let beat = 0
    const step = () => {
      for (; beat < 16 && first + beat * 0.6 < context.currentTime + 0.2; beat++) {
        const when = Math.max(context.currentTime, first + beat * 0.6)
        click(context, when, beat % 4 === 0, out)
        const up = [0, 2, 4, 2][beat % 4]!
        reedNote(context, base + up, { when, seconds: 0.52, gain: 0.2, to: out })
      }
      if (context.currentTime > first + 16 * 0.6) stop()
    }
    const id = setInterval(step, 60)
    step()
    end = () => {
      pass()
      clearInterval(id)
      fadeOut(context, out)
    }
  }
  return { playing, toggle }
}
