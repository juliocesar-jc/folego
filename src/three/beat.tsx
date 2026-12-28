import { useFrame, useThree, type RootState } from '@react-three/fiber'
import { createContext, useContext, useEffect, useRef } from 'react'
import { damp } from './motion.ts'

/** O compasso da cena: um só relógio para tudo o que se mexe. */
export interface Beat {
  /** Segundos deste quadro, já sem os saltos de quem voltou de uma pausa. */
  dt: number
  time: number
  /** Tempo real desde o quadro anterior, para medir o aparelho. */
  gap: number
  /** 1 enquanto alguém toca, 0 com a cena em repouso: respiração, pulso e ar se apagam juntos. */
  live: number
}

export const newBeat = (): Beat => ({ dt: 1 / 60, time: 0, gap: 0, live: 0 })
export const BeatContext = createContext<Beat>(newBeat())

/** Como `useFrame`, com o tempo da cena. */
export function useTick(run: (dt: number, beat: Beat, state: RootState) => void, priority?: number) {
  const beat = useContext(BeatContext)
  useFrame((state) => run(beat.dt, beat, state), priority)
}

/** Depois da última nota, a mão ainda respira um pouco antes de a cena parar. */
const TAIL = 1500
/** Esperando a pessoa achar a nota: passado isto, a dica fica parada e a bateria descansa. */
const PATIENT = 8000
/** Milissegundos entre desenhos: em telas de 120 quadros, um sim e um não. Só esperando, metade basta. */
const [FAST, IDLE] = [10, 30]

/** Quadro velho demais é volta de uma pausa: conta como um só. */
export const stepOf = (gap: number) => (gap > 0.3 ? 1 / 60 : Math.min(gap, 1 / 12))

/** Decide quando há quadro novo. Sem nada se mexendo, nada é calculado nem desenhado. */
export function Pulse({ playing, asking }: { playing: boolean; asking: string }) {
  const beat = useContext(BeatContext)
  const { invalidate } = useThree()
  const s = useRef({ last: 0, drawn: 0, until: 0, changed: 0 })
  useEffect(() => {
    const now = performance.now()
    s.current.changed = now
    s.current.until = playing ? Infinity : now + (asking ? PATIENT : TAIL)
    invalidate()
  }, [playing, asking, invalidate])
  useFrame(() => {
    const now = performance.now()
    beat.gap = (now - s.current.last) / 1000
    s.current.last = now
    beat.dt = stepOf(beat.gap)
    beat.time += beat.dt
    const awake = now < s.current.until
    beat.live = damp(beat.live, awake ? 1 : 0, awake ? 3 : 1.8, beat.dt)
    if (!awake && beat.live < 0.02) beat.live = 0
    else invalidate()
  }, -3)
  useFrame(({ gl, scene, camera }) => {
    const now = performance.now()
    const busy = playing || now - s.current.changed < TAIL
    if (now - s.current.drawn < (busy ? FAST : IDLE)) {
      // O último quadro de um movimento não pode ficar sem desenho.
      invalidate()
      return
    }
    s.current.drawn = now
    gl.render(scene, camera)
  }, 1)
  return null
}
