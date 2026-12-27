import { midiToFreq } from '../music/notes.ts'

const waves = new WeakMap<BaseAudioContext, PeriodicWave>()

function reedWave(context: BaseAudioContext): PeriodicWave {
  let wave = waves.get(context)
  if (!wave) {
    const harmonics = Float32Array.from({ length: 12 }, (_, k) => (k === 0 ? 0 : k ** -1.1))
    wave = context.createPeriodicWave(new Float32Array(12), harmonics)
    waves.set(context, wave)
  }
  return wave
}

interface Voice {
  when: number
  seconds: number
  gain: number
  to?: AudioNode
}

/** Nota com timbre parecido com palheta. */
export function reedNote(context: AudioContext, midi: number, { when, seconds, gain, to }: Voice) {
  const osc = context.createOscillator()
  osc.setPeriodicWave(reedWave(context))
  osc.frequency.value = midiToFreq(midi)
  const amp = context.createGain()
  const end = when + seconds
  amp.gain.setValueAtTime(0, when)
  amp.gain.linearRampToValueAtTime(gain, when + 0.03)
  amp.gain.setValueAtTime(gain, Math.max(when + 0.03, end - 0.06))
  amp.gain.linearRampToValueAtTime(0, end)
  osc.connect(amp).connect(to ?? context.destination)
  osc.start(when)
  osc.stop(end + 0.02)
}

/** Nota dedilhada, para o acompanhamento. */
export function pluck(context: AudioContext, midi: number, { when, seconds, gain, to }: Voice) {
  const osc = context.createOscillator()
  osc.type = 'triangle'
  osc.frequency.value = midiToFreq(midi)
  const amp = context.createGain()
  amp.gain.setValueAtTime(0.0001, when)
  amp.gain.exponentialRampToValueAtTime(gain, when + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, when + seconds)
  osc.connect(amp).connect(to ?? context.destination)
  osc.start(when)
  osc.stop(when + seconds + 0.02)
}

/** Clique seco e curto: não dura o bastante para o app confundir com nota. */
export function click(context: AudioContext, when: number, strong: boolean, to?: AudioNode) {
  const osc = context.createOscillator()
  osc.type = 'square'
  osc.frequency.value = strong ? 1900 : 1300
  const amp = context.createGain()
  amp.gain.setValueAtTime(strong ? 0.22 : 0.13, when)
  amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.03)
  osc.connect(amp).connect(to ?? context.destination)
  osc.start(when)
  osc.stop(when + 0.04)
}

export interface Player {
  stop: () => void
  /** Duração em ms. */
  length: number
}

/** Toca uma sequência e avisa quando cada nota começa; -1 quando termina. */
export function playNotes(
  context: AudioContext,
  notes: { midi: number; also?: number[]; from: number; seconds: number }[],
  onNote?: (index: number) => void,
): Player {
  const master = context.createGain()
  master.connect(context.destination)
  const start = context.currentTime + 0.08
  for (const n of notes) {
    const midis = [n.midi, ...(n.also ?? [])]
    for (const midi of midis) reedNote(context, midi, { when: start + n.from, seconds: n.seconds * 0.92, gain: 0.2 / Math.sqrt(midis.length), to: master })
  }
  const timers = notes.map((n, i) => setTimeout(() => onNote?.(i), (0.08 + n.from) * 1000))
  const length = Math.max(0, ...notes.map((n) => n.from + n.seconds)) * 1000 + 80
  timers.push(setTimeout(() => onNote?.(-1), length))
  return {
    length,
    stop: () => {
      timers.forEach(clearTimeout)
      master.disconnect()
      onNote?.(-1)
    },
  }
}
