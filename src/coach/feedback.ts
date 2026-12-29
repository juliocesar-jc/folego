import type { Heard } from '../audio/listener.ts'
import type { Direction, HarpNote } from '../music/harmonica.ts'
import { playOf, type Instrument, type Play } from '../music/instrument.ts'
import { chordOf } from '../music/chords.ts'

const how = (dir: Direction) => (dir === 'blow' ? 'soprado' : 'aspirado')

export function describe(h: Heard): string | null {
  if (h.kind === 'two') return `Os furos ${h.holes[0]} e ${h.holes[1]} soaram juntos. Feche um pouco mais os lábios.`
  if (h.kind === 'bend') return `O furo ${h.from.hole} ${how(h.from.dir)} saiu mais grave. Relaxe a boca e a língua.`
  if (h.kind === 'over') return `Saiu um overblow no furo ${h.from.hole}. Relaxe a boca para a nota normal.`
  if (h.kind === 'unclear') return 'Ouvi um som, mas não separei a nota. Tente um sopro mais firme e contínuo.'
  return null
}

const list = (items: (string | number)[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`)
const holesOf = (chord: Play[]) => chord.map((p) => p.spot!.hole)

function askChord(inst: Instrument, chord: Play[]): string {
  if (inst.id === 'gaita') return `${chord[0]!.tone === 'blow' ? 'Sopre' : 'Aspire'} no ${list(holesOf(chord))} ao mesmo tempo.`
  const name = chordOf(chord.map((p) => p.midi))
  return `${name ? `${name.name}: ` : ''}${list(chord.map((p) => p.label))} juntos.`
}

function correctChord(inst: Instrument, h: Heard, chord: Play[]): string {
  if (h.kind !== 'chord') return describe(h) ?? 'Ouvi uma nota só. Toque todas juntas.'
  if (h.instead) {
    const other = chordOf(h.instead)
    return `${other ? `Esse foi ${other.name}. ` : 'Esse foi outro acorde. '}${askChord(inst, chord)}`
  }
  if (h.missing.length) {
    const out = chord.filter((p) => h.missing.includes(p.midi))
    if (inst.id === 'gaita') return `Faltou o ${list(holesOf(out))}. Abra um pouco a boca e mire no meio do acorde.`
    return `Faltou ${list(out.map((p) => p.label))}. Afunde as teclas juntas e use mais ar.`
  }
  const extra = h.extra === null ? null : playOf(inst, h.extra)
  if (inst.id === 'gaita') return 'Entrou um furo a mais. Feche um pouco os cantos da boca.'
  return `${extra?.label ?? 'Outra nota'} entrou junto. Confira os dedos.`
}

/** O que fazer para tirar a nota, em uma frase curta. */
export function ask(inst: Instrument, want: Play): string {
  if (want.chord) return askChord(inst, want.chord)
  if (inst.id === 'flauta') return `Agora ${want.label}.`
  if (inst.id === 'escaleta') return want.finger ? `${want.label} com o dedo ${want.finger}.` : `Toque ${want.label}.`
  const { hole, dir, bend, over } = want.spot!
  if (over) return `Overblow no ${hole}: boca de bend, ${dir === 'blow' ? 'soprando' : 'aspirando'}.`
  if (bend) return `${dir === 'draw' ? 'Aspire' : 'Sopre'} no ${hole} e desça ${bend === 1 ? 'meio tom' : bend === 2 ? 'um tom' : 'um tom e meio'}.`
  return `${dir === 'blow' ? 'Sopre' : 'Aspire'} no ${hole}.`
}

function correctHarp(h: Heard, want: Required<Pick<Play, 'spot'>>, midi: number): string {
  const { hole, dir, bend, over } = want.spot
  if ((bend || over) && 'midi' in h) {
    const from = h.kind === 'note' ? (h.notes.find((n) => n.hole === hole) ?? h.notes[0]!) : h.from
    if (from.hole === hole) {
      if (over) return h.kind === 'note' ? 'Saiu a nota normal. Forme a boca do bend antes de soprar.' : 'Quase. Mantenha a boca de bend e troque só o sentido do ar.'
      return h.midi > midi ? 'Desceu pouco. Puxe mais a língua, sem aumentar o ar.' : 'Desceu demais. Volte a língua um pouco.'
    }
  }
  if (h.kind !== 'note') return describe(h) ?? ''
  const heard: HarpNote = h.notes.find((n) => n.dir === dir) ?? h.notes[0]!
  const what = `Ouvi o furo ${heard.hole} ${how(heard.dir)}.`
  if (heard.hole === hole) return `${what} O furo está certo, agora ${dir === 'blow' ? 'sopre' : 'puxe o ar'}.`
  const steps = Math.abs(hole - heard.hole)
  const move = `Vá ${steps === 1 ? 'um furo' : `${steps} furos`} para a ${hole > heard.hole ? 'direita' : 'esquerda'}`
  return heard.dir === dir ? `${what} ${move}.` : `${what} ${move} e ${dir === 'blow' ? 'sopre' : 'puxe o ar'}.`
}

/** Diz o que houve e o que tentar, sempre em relação à nota pedida. */
export function correct(inst: Instrument, h: Heard, want: Play): string {
  if (want.chord) return correctChord(inst, h, want.chord)
  if ('midi' in h && h.midi === want.midi) {
    return h.cents > 0 ? 'É essa nota, só que um pouco alta. Alivie até ela assentar.' : 'É essa nota, só que um pouco baixa. Suba devagar.'
  }
  if (inst.id === 'gaita') return correctHarp(h, { spot: want.spot! }, want.midi)
  if (!('midi' in h)) return describe(h) ?? ''
  const heard = playOf(inst, h.midi)
  const what = `Ouvi ${heard?.label ?? 'outra nota'}.`
  if (inst.id === 'flauta') {
    if (h.midi - want.midi === 12) {
      return want.midi >= 88 ? `${what} Feche um pouco a fresta do polegar.` : 'A nota pulou para cima. Sopre mais leve e vede bem o polegar.'
    }
    if (want.midi - h.midi === 12) return 'Saiu a grave. Abra só uma fresta no polegar.'
    if (h.midi > want.midi) return `${what} Algum furo está aberto. Confira de cima para baixo.`
    return `${what} Há dedos a mais fechados.`
  }
  const side = h.midi > want.midi ? 'esquerda' : 'direita'
  if ((h.midi - want.midi) % 12 === 0) return `Ouvi ${want.label}, mas de outra oitava. O pedido fica para a ${side}.`
  return `${what} ${want.label} fica para a ${side}.`
}
