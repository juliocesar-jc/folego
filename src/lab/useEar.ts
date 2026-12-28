import { useEffect, useMemo, useRef, useState } from 'react'
import tapUrl from '../audio/tap.js?url&no-inline'
import { gateFor } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import { VoiceLine, type Point, type Puff } from './voice.ts'

/** Do som à medida passam uns 70 ms. O desenho fica este tanto atrás do relógio, e assim nunca falta traço na ponta da pena. */
const BEHIND = 0.085

export interface Ear {
  /** Hora do desenho, em segundos do relógio de áudio, sem os degraus dele. */
  now: () => number
  /** O app vai fazer um som: durante este tempo o microfone vale como silêncio. */
  mute: (ms: number) => void
}

export interface Heard {
  points: Point[]
  puffs: Puff[]
}

/**
 * Ouve cada amostra do microfone, sem buracos e com a hora certa de cada uma. `mic.listen` olha uma vez por quadro
 * da tela e responde com notas; aqui interessa o caminho entre elas.
 */
export function useEar(mic: Microphone, range: [low: number, high: number], each: (heard: Heard) => void): { ear: Ear; failed: boolean } {
  const latest = useRef(each)
  latest.current = each
  const [failed, setFailed] = useState(false)
  const mutedUntil = useRef(0)
  const [low, high] = range
  const line = useRef<VoiceLine | null>(null)
  if (line.current) line.current.range = [low, high]

  useEffect(() => {
    const { context } = mic
    let ended = false
    let source: MediaStreamAudioSourceNode | null = null
    let tap: AudioWorkletNode | null = null
    let next = 0
    const open = async () => {
      await context.audioWorklet.addModule(tapUrl)
      if (ended) return
      source = context.createMediaStreamSource(mic.input)
      tap = new AudioWorkletNode(context, 'tap', { numberOfOutputs: 1 })
      tap.port.onmessage = ({ data: { block, at } }: MessageEvent<{ block: Float32Array; at: number }>) => {
        // Começo, ou o áudio parou e voltou: a contagem de amostras recomeça da hora nova.
        if (!line.current || Math.abs(at - next) > 0.05) line.current = new VoiceLine(context.sampleRate, gateFor(mic.noise), [low, high], at)
        next = at + block.length / context.sampleRate
        if (at < mutedUntil.current) block.fill(0)
        latest.current(line.current.push(block))
      }
      source.connect(tap)
      // Sem ligação com a saída, alguns navegadores não chamam o nó. Ele só devolve silêncio.
      tap.connect(context.destination)
    }
    open().catch(() => setFailed(true))
    const wake = () => document.visibilityState === 'visible' && void context.resume()
    document.addEventListener('visibilitychange', wake)
    return () => {
      ended = true
      line.current = null
      document.removeEventListener('visibilitychange', wake)
      source?.disconnect()
      tap?.disconnect()
      if (tap) tap.port.onmessage = null
    }
    // A faixa muda sem reabrir o microfone: ela vai direto para a linha que já está ouvindo.
  }, [mic])

  const ear = useMemo<Ear>(() => {
    let ahead: number | null = null
    return {
      now: () => {
        // O relógio do áudio anda aos saltos; o da tela é liso. A diferença entre os dois, na média, junta as duas virtudes.
        const real = performance.now() / 1000
        const gap = mic.context.currentTime - real
        ahead = ahead === null || Math.abs(gap - ahead) > 0.06 ? gap : ahead + (gap - ahead) * 0.05
        return real + ahead - BEHIND
      },
      mute: (ms) => {
        mic.mute(ms)
        mutedUntil.current = ms ? mic.context.currentTime + ms / 1000 : 0
      },
    }
  }, [mic])
  return { ear, failed }
}

/** Desenha a cada quadro, fora do React. */
export function useFrame(draw: () => void) {
  const latest = useRef(draw)
  latest.current = draw
  useEffect(() => {
    let frame = 0
    const loop = () => {
      latest.current()
      frame = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(frame)
  }, [])
}
