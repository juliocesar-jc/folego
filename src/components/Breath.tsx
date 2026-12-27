import { useRef } from 'react'
import { getAudio } from '../audio/context.ts'
import { reedNote } from '../audio/synth.ts'
import { INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import { Photo } from './Photo.tsx'

/** Ondas de som em volta do instrumento, no compasso de uma respiração calma. */
export function Waves() {
  return (
    <svg className="waves" viewBox="0 0 1000 1000" aria-hidden="true">
      {[480, 400, 320, 240, 160, 80].map((r, i) => <circle key={r} cx="500" cy="500" r={r} style={{ '--i': i } as React.CSSProperties} />)}
    </svg>
  )
}

/** Frase curta de cada instrumento, em um arpejo qualquer: semitons e tempos. */
const RIFF: Record<InstrumentId, [midi: number, at: number, long: number][]> = {
  gaita: [[67, 0, 0.18], [72, 0.18, 0.18], [76, 0.36, 0.18], [79, 0.54, 0.7], [76, 0.54, 0.7]],
  flauta: [[79, 0, 0.16], [83, 0.16, 0.16], [86, 0.32, 0.16], [91, 0.48, 0.75]],
  escaleta: [[60, 0, 0.2], [64, 0.2, 0.2], [67, 0.4, 0.2], [72, 0.6, 0.8], [67, 0.6, 0.8], [64, 0.6, 0.8]],
}

/** Toca a frase curta do instrumento. */
export async function sing(of: InstrumentId) {
  const audio = await getAudio()
  for (const [midi, at, long] of RIFF[of]) reedNote(audio, midi, { when: audio.currentTime + 0.03 + at, seconds: long, gain: 0.13, to: audio.destination })
}

/** O instrumento do cartaz: acompanha o ponteiro e responde ao toque com som. */
export function Star({ of }: { of: InstrumentId }) {
  const box = useRef<HTMLDivElement>(null)
  const tilt = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !box.current) return
    const r = box.current.getBoundingClientRect()
    box.current.style.setProperty('--tx', String((e.clientX - r.left) / r.width - 0.5))
    box.current.style.setProperty('--ty', String((e.clientY - r.top) / r.height - 0.5))
  }
  const rest = () => ['--tx', '--ty'].forEach((v) => box.current?.style.setProperty(v, '0'))
  const touch = async () => {
    await sing(of)
    const el = box.current
    if (!el) return
    delete el.dataset.sing
    void el.offsetWidth
    el.dataset.sing = ''
  }
  return (
    <div className="hero-photo" ref={box} onPointerMove={tilt} onPointerLeave={rest}>
      <Waves />
      <button className="star" aria-label={`Ouvir ${INSTRUMENTS[of].the}`} onClick={() => void touch()}><Photo of={of} /></button>
    </div>
  )
}

/** Adesivo de cartaz: uma estrela de pontas curtas com uma frase dentro. */
export function Sticker({ big, small }: { big: string; small: string }) {
  const points = Array.from({ length: 36 }, (_, i) => {
    const r = i % 2 ? 50 : 45
    const a = (i / 36) * Math.PI * 2
    return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`
  }).join(' ')
  return <p className="sticker"><svg viewBox="0 0 100 100" aria-hidden="true"><polygon points={points} /></svg><strong>{big}</strong> <span>{small}</span></p>
}
