import type { InstrumentId } from '../music/instrument.ts'
import { midiToFreq } from '../music/notes.ts'
import { bank, loadBank, named, nearest, timbre, type BankId, type Piece } from './bank.ts'
import { fadeOut, room } from './room.ts'
import { clickGain } from './volume.ts'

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

interface WindVoice extends Voice {
  /** Sem isto, vale o instrumento escolhido no app. */
  of?: InstrumentId
  /** Semitons do bend: a nota nasce na altura natural e desce, como na boca. */
  bend?: number
}

/** Quanto a gravação precisa subir para soar tão forte quanto o antigo som sintetizado. */
const LEVEL: Record<BankId, number> = { gaita: 3.8, flauta: 3.8, escaleta: 3.4, violao: 4.4, banda: 1, sinais: 1, plateia: 1 }
/** A gaita gravada de perto fere no fone: entre 2 e 6 kHz ela tinha bem mais força que os outros instrumentos. Aqui ela recua, como a alguns passos de distância. */
const SOFTEN: Partial<Record<InstrumentId, [BiquadFilterType, number, number, number][]>> = {
  gaita: [['peaking', 3300, -8, 0.6], ['highshelf', 6500, -5, 0]],
}

/** O caminho da nota até a saída, já com o recuo do instrumento. */
function soften(context: BaseAudioContext, of: InstrumentId, out: AudioNode): AudioNode {
  return (SOFTEN[of] ?? []).reduceRight<AudioNode>((next, [type, hz, db, q]) => {
    const f = context.createBiquadFilter()
    f.type = type
    f.frequency.value = hz
    f.gain.value = db
    f.Q.value = q
    f.connect(next)
    return f
  }, out)
}

/** Tempo que a nota leva para morrer quando o ar para. */
const RELEASE: Record<InstrumentId, number> = { gaita: 0.028, flauta: 0.034, escaleta: 0.022 }

/** Ninguém toca duas notas iguais: um fio de diferença na altura e na força. */
const human = (by: number) => 1 + (Math.random() * 2 - 1) * by

function play(context: BaseAudioContext, buffer: AudioBuffer, piece: Piece, when: number, long: number, cents: number): AudioBufferSourceNode {
  const source = context.createBufferSource()
  source.buffer = buffer
  source.detune.value = cents
  if (piece.loop) {
    source.loop = true
    source.loopStart = piece.at + piece.loop[0]!
    source.loopEnd = piece.at + piece.loop[1]!
    source.start(when, piece.at)
    source.stop(when + long)
  } else source.start(when, piece.at, piece.long)
  return source
}

/** Nota sustentada, no som do instrumento. */
export function reedNote(context: BaseAudioContext, midi: number, { when, seconds, gain, to, of = timbre(), bend = 0 }: WindVoice) {
  const sounds = bank(of)
  const out = to ?? room(context)
  if (!sounds) return tone(context, midi, { when, seconds, gain, to: out })
  const piece = nearest(sounds.pieces, midi)
  const release = RELEASE[of]
  const cents = (midi - piece.midi!) * 100 + (Math.random() * 2 - 1) * 3
  const source = play(context, sounds.buffer, piece, when, seconds + release * 9, cents)
  const amp = context.createGain()
  const level = gain * LEVEL[of] * 10 ** ((piece.trim ?? 0) / 20) * human(0.06)
  const end = when + seconds
  amp.gain.setValueAtTime(level, when)
  if (seconds > 0.5) {
    // Nota longa respira: cresce um pouco e cede antes de acabar.
    amp.gain.setValueAtTime(level * 0.92, when)
    amp.gain.linearRampToValueAtTime(level * 1.04, when + seconds * 0.45)
    amp.gain.linearRampToValueAtTime(level * 0.9, end)
  } else amp.gain.setValueAtTime(level, end)
  amp.gain.setTargetAtTime(0, end, release)
  if (bend) {
    const drop = Math.min(0.13, seconds * 0.35)
    source.detune.setValueAtTime(cents + bend * 100, when)
    source.detune.setValueAtTime(cents + bend * 100, when + drop * 0.35)
    source.detune.linearRampToValueAtTime(cents, when + drop)
  }
  // O vibrato só chega depois que a nota firma. A escaleta gravada já traz o dela.
  if (seconds > 0.8 && of !== 'escaleta') {
    const wave = context.createOscillator()
    const depth = context.createGain()
    wave.frequency.value = 5.1 * human(0.05)
    const from = when + Math.min(0.55, seconds * 0.4)
    depth.gain.setValueAtTime(0, when)
    depth.gain.setValueAtTime(0, from)
    if (of === 'flauta') {
      depth.gain.linearRampToValueAtTime(9, from + 0.5)
      wave.connect(depth).connect(source.detune)
    } else {
      // Na gaita, o vibrato é da mão: muda mais o volume que a altura.
      depth.gain.linearRampToValueAtTime(level * 0.16, from + 0.5)
      wave.connect(depth).connect(amp.gain)
    }
    wave.start(when)
    wave.stop(end + release * 7)
  }
  source.connect(amp).connect(soften(context, of, out))
}

/** Som de reserva, enquanto as gravações não chegam. */
function tone(context: BaseAudioContext, midi: number, { when, seconds, gain, to }: Required<Voice>) {
  const osc = context.createOscillator()
  osc.setPeriodicWave(reedWave(context))
  osc.frequency.value = midiToFreq(midi)
  const amp = context.createGain()
  const end = when + seconds
  amp.gain.setValueAtTime(0, when)
  amp.gain.linearRampToValueAtTime(gain, when + 0.03)
  amp.gain.setValueAtTime(gain, Math.max(when + 0.03, end - 0.06))
  amp.gain.linearRampToValueAtTime(0, end)
  osc.connect(amp).connect(to)
  osc.start(when)
  osc.stop(end + 0.02)
}

/** Nota dedilhada, para o acompanhamento. `with` diz se é o violão ou o contrabaixo. */
export function pluck(context: BaseAudioContext, midi: number, { when, seconds, gain, to, with: from = 'violao' }: Voice & { with?: 'violao' | 'banda' }) {
  const sounds = bank(from)
  const out = to ?? room(context)
  if (!sounds) {
    const osc = context.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = midiToFreq(midi < 40 ? midi + 12 : midi)
    const amp = context.createGain()
    amp.gain.setValueAtTime(0.0001, when)
    amp.gain.exponentialRampToValueAtTime(gain, when + 0.008)
    amp.gain.exponentialRampToValueAtTime(0.0001, when + seconds)
    osc.connect(amp).connect(out)
    osc.start(when)
    osc.stop(when + seconds + 0.02)
    return
  }
  const piece = nearest(sounds.pieces.filter((p) => p.midi !== undefined), midi)
  const source = play(context, sounds.buffer, piece, when, piece.long, (midi - piece.midi!) * 100 + (Math.random() * 2 - 1) * 2)
  const amp = context.createGain()
  amp.gain.setValueAtTime(gain * LEVEL.violao * human(0.08), when)
  // A mão abafa a corda quando a próxima vai soar.
  amp.gain.setTargetAtTime(0, when + seconds, 0.05)
  source.connect(amp).connect(out)
}

/** Um som pelo nome: percussão da banda ou sinal do app. */
export function hit(context: BaseAudioContext, from: 'banda' | 'sinais' | 'plateia', name: string, { when, gain, to }: Omit<Voice, 'seconds'>): boolean {
  const sounds = bank(from)
  const piece = sounds && named(sounds.pieces, name)
  if (!piece) return false
  const source = play(context, sounds.buffer, piece, when, piece.long, (Math.random() * 2 - 1) * (from === 'banda' ? 14 : 0))
  const amp = context.createGain()
  amp.gain.value = gain * (from === 'banda' ? human(0.1) : 1)
  source.connect(amp).connect(to ?? room(context))
  return true
}

/** A plateia do recital. O arquivo só é pedido por quem vai se apresentar. */
export async function applause(context: BaseAudioContext, gain = 0.5) {
  await loadBank('plateia').catch(() => undefined)
  hit(context, 'plateia', 'aplauso', { when: context.currentTime + 0.05, gain })
}

/** Sininho de vibrafone, na altura pedida. */
export function chime(context: BaseAudioContext, midi: number, { when, gain, to }: Omit<Voice, 'seconds'>): boolean {
  const sounds = bank('sinais')
  if (!sounds) return false
  const piece = nearest(sounds.pieces.filter((p) => p.name === 'sino'), midi)
  const amp = context.createGain()
  amp.gain.value = gain
  play(context, sounds.buffer, piece, when, piece.long, (midi - piece.midi!) * 100).connect(amp).connect(to ?? room(context))
  return true
}

/** Batida do metrônomo em madeira. Seca e curta: não dura o bastante para o app confundir com nota. */
export function click(context: BaseAudioContext, when: number, strong: boolean, to?: AudioNode) {
  const level = clickGain()
  if (level <= 0) return
  if (hit(context, 'sinais', strong ? 'tempo-forte' : 'tempo', { when, gain: (strong ? 0.75 : 0.5) * level, ...(to ? { to } : {}) })) return
  const osc = context.createOscillator()
  osc.type = 'square'
  osc.frequency.value = strong ? 1900 : 1300
  const amp = context.createGain()
  amp.gain.setValueAtTime((strong ? 0.22 : 0.13) * level, when)
  amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.03)
  osc.connect(amp).connect(to ?? room(context))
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
  master.connect(room(context))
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
      fadeOut(context, master)
      onNote?.(-1)
    },
  }
}
