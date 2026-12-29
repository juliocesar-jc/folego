import { mkdirSync, writeFileSync } from 'node:fs'
import { drillById } from '../../src/content/lessons.ts'
import { buildInstrument } from '../../src/music/instrument.ts'
import { playsOf } from '../../src/music/plays.ts'
import { inTempo } from '../../src/practice/tempo.ts'
import { songById } from '../../src/content/songs.ts'
import { CLEAN, sing } from '../voz.ts'
import { reed, TIMBRES, type Timbre, type Tone } from '../synth.ts'

const RATE = 48000
export const DIR = new URL('../.audio/', import.meta.url).pathname
/** Silêncio inicial: tempo para calibrar e chegar à tela de tocar. */
const LEAD = 6
/** Calibração mais a contagem de um compasso a 55 bpm. */
const RHYTHM_LEAD = 6.4

const hush = (s: number, seed: number) => reed([], s, RATE, { ...TIMBRES.redondo!, breath: 0.004 }, seed)
const voice = TIMBRES['celular sem graves']!

/** Notas de 0,8 s separadas por silêncio. */
function wav(sequence: Tone[][], timbre: Timbre = voice): Buffer {
  const parts = [hush(LEAD, 1)]
  sequence.forEach((tones, i) => parts.push(reed(tones, 0.8, RATE, timbre, i + 2), hush(0.4, i + 90)))
  return pack([...parts, hush(20, 5)])
}

/** Uma música no andamento, com uma respiração curta entre as notas. */
function tune(id: string, bpm: number, lead: number): Buffer {
  const beat = 60 / bpm
  const parts = [hush(lead, 1)]
  let at = 0
  songById(id).notes.forEach((n, i) => {
    if (n.start > at) parts.push(hush((n.start - at) * beat, i + 50))
    const sound = n.beats * beat - 0.09
    parts.push(reed([{ midi: n.midi }], sound, RATE, voice, i + 2), hush(0.09, i + 200))
    at = n.start + n.beats
  })
  return pack([...parts, hush(20, 5)])
}

/** Os primeiros compassos de uma música, uma vez em cada degrau da subida de andamento. */
function climb(id: string, bars: number, tempos: number[]): Buffer {
  const { notes, beatsPerBar } = songById(id)
  const parts = [hush(RHYTHM_LEAD - beatsPerBar * (60 / tempos[0]!), 1)]
  tempos.forEach((bpm, pass) => {
    const beat = 60 / bpm
    let at = 0
    // A contagem de um compasso vem antes de cada passada. A primeira já está no silêncio do começo, menos este tanto.
    parts.push(hush((pass ? 0.15 : 0) + beatsPerBar * beat, pass))
    notes.filter((n) => n.start < bars * beatsPerBar).forEach((n, i) => {
      if (n.start > at) parts.push(hush((n.start - at) * beat, i + 50))
      parts.push(reed([{ midi: n.midi }], n.beats * beat - 0.09, RATE, voice, i + 2), hush(0.09, i + 200))
      at = n.start + n.beats
    })
    parts.push(hush((bars * beatsPerBar - at) * beat + 0.45, pass + 70))
  })
  return pack([...parts, hush(20, 5)])
}

/** A mesma música cantada, uma oitava abaixo, por uma voz sintética com vibrato e respiração. */
function sung(id: string, bpm: number): Buffer {
  const beat = 60 / bpm
  const notes = songById(id).notes.map((n) => ({ midi: n.midi - 12, from: n.start * beat, to: (n.start + n.beats) * beat - 0.06 }))
  return pack([hush(LEAD, 1), sing(notes, { ...CLEAN, vibrato: 25, breath: 0.04 }, RATE), hush(20, 5)])
}

function pack(parts: Float32Array[]): Buffer {
  const total = parts.reduce((n, p) => n + p.length, 0)
  const out = Buffer.alloc(44 + total * 2)
  out.write('RIFF', 0)
  out.writeUInt32LE(36 + total * 2, 4)
  out.write('WAVEfmt ', 8)
  out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20)
  out.writeUInt16LE(1, 22)
  out.writeUInt32LE(RATE, 24)
  out.writeUInt32LE(RATE * 2, 28)
  out.writeUInt16LE(2, 32)
  out.writeUInt16LE(16, 34)
  out.write('data', 36)
  out.writeUInt32LE(total * 2, 40)
  let at = 44
  for (const p of parts) for (const v of p) at = out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), at)
  return out
}

/** MIDI mínimo: uma trilha, semínimas a 120 bpm. */
function midi(notes: number[]): Buffer {
  const track = Buffer.from([...notes.flatMap((n) => [0, 0x90, n, 80, 0x83, 0x60, 0x80, n, 0]), 0, 0xff, 0x2f, 0])
  const head = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0, 0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 0])
  head.writeUInt32BE(track.length, 18)
  return Buffer.concat([head, track])
}

export default function setup() {
  mkdirSync(DIR, { recursive: true })
  const scale = [72, 74, 76, 77, 79, 81, 84, 83]
  writeFileSync(`${DIR}escala.wav`, wav(scale.map((midi) => [{ midi }])))
  writeFileSync(`${DIR}escala.mid`, midi(scale))
  // Furos 4 e 5 juntos, depois o furo errado, depois o certo.
  writeFileSync(`${DIR}erros.wav`, wav([[{ midi: 72 }, { midi: 76, gain: 0.9 }], [{ midi: 79 }], [{ midi: 72 }]]))
  // Sala quieta, para usar os botões sem nenhuma nota no caminho.
  writeFileSync(`${DIR}silencio.wav`, pack([hush(40, 7)]))
  // Duas vezes: com o computador ocupado, a primeira nota pode soar antes de o app escutar.
  writeFileSync(`${DIR}inicio.wav`, wav([72, 76, 77, 79, 72, 76, 77, 79].map((midi) => [{ midi }])))
  // Primeiro exercício da mão esquerda na flauta, com timbre quase só de fundamental.
  writeFileSync(`${DIR}flauta.wav`, wav([83, 81, 79, 81, 83, 79, 83, 81, 79, 79, 81, 83].map((midi) => [{ midi }]), { rolloff: 2.2, fundamental: 1, breath: 0.04 }))
  writeFileSync(`${DIR}aprender.wav`, tune('mary', 92, LEAD))
  writeFileSync(`${DIR}cantar.wav`, sung('mary', 100))
  // No modo com ritmo a música precisa entrar junto com o fim da contagem.
  writeFileSync(`${DIR}ritmo.wav`, tune('mary', 55, RHYTHM_LEAD))
  writeFileSync(`${DIR}subida.wav`, climb('mary', 1, [55, 64, 74, 83, 92]))
  // O exercício "limpa-sopro" no metrônomo, a 72: uma nota por batida, com as pausas que o app põe.
  const beat = 60 / 72
  const drill = inTempo(playsOf(buildInstrument('gaita', { harp: 'C', flute: 'german', melodica: 32 } as never), drillById('limpa-sopro').notes))!
  const paced = drill.notes.flatMap((n, i) => {
    const before = drill.notes[i - 1]
    const gap = before ? (n.start - before.start - before.beats) * beat : 0
    return [...(gap ? [hush(gap, i + 50)] : []), reed([{ midi: n.midi }], n.beats * beat - 0.09, RATE, voice, i + 2), hush(0.09, i + 200)]
  })
  writeFileSync(`${DIR}compasso.wav`, pack([hush(RHYTHM_LEAD - 4 * (60 / 55 - beat), 1), ...paced, hush(20, 5)]))
  // Um Lá bem baixo e firme, para o afinador e a nota longa.
  writeFileSync(`${DIR}afinador.wav`, pack([hush(5, 1), reed([{ midi: 81, cents: -20 }], 9, RATE, voice, 3), hush(20, 5)]))
  // No andamento normal a contagem é mais curta.
  writeFileSync(`${DIR}recital.wav`, tune('mary', 92, RHYTHM_LEAD - 4 * (60 / 55 - 60 / 92)))
}
