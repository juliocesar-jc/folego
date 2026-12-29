import { chordOf } from './chords.ts'
import { parseTab } from './harmonica.ts'
import { playOf, spotPlay, usesFlats, type Instrument, type Play } from './instrument.ts'
import { noteName } from './notes.ts'
import { pitch } from './song.ts'

export interface DrillNote extends Play {
  /** Tempo de som limpo para valer, em ms. Sem valor, basta a nota se firmar. */
  hold?: number
}

function chordPlay(inst: Instrument, notes: DrillNote[]): DrillNote {
  const midis = notes.map((n) => n.midi)
  const name = chordOf(midis, usesFlats(inst))
  const holes = notes.flatMap((n) => n.spot?.hole ?? [])
  const label = holes.length
    // "34" se leria trinta e quatro, e "−2 3" como aspirar um e soprar o outro.
    ? notes[0]!.tone === 'draw' ? holes.map((h) => `−${h}`).join('') : holes.join('+')
    : name?.letter ?? notes.map((n) => n.label).join(' ')
  const hold = notes.find((n) => n.hold)?.hold
  return { midi: Math.min(...midis), label, sub: (holes.length ? name?.letter : name?.name) ?? '', tone: notes[0]!.tone, chord: notes, ...(hold ? { hold } : {}) }
}

/** "4 -4*1500" na gaita e "C4@1 E4@3*900" nos outros viram notas do instrumento. Com "+", soam juntas. */
export function playsOf(inst: Instrument, text: string): DrillNote[] {
  return text.trim().split(/\s+/).filter(Boolean).flatMap((token) => {
    if (token.includes('+')) {
      const parts = token.split('+')
      const notes = parts.flatMap((t) => playsOf(inst, t))
      return notes.length === parts.length ? [chordPlay(inst, notes)] : []
    }
    const [body, hold] = token.split('*') as [string, string?]
    const [name, finger] = body.split('@') as [string, string?]
    const spot = inst.id === 'gaita' ? parseTab(name) : null
    const play = inst.id === 'gaita' ? spot && spotPlay(inst.harp, spot) : playOf(inst, pitch(name))
    // Quem escreveu o exercício escolheu o nome: "F#5" é Fá sustenido também na flauta, que costuma usar bemóis.
    const sign = inst.id !== 'gaita' && /^[A-G]([#b])/.exec(name)?.[1]
    const named = play && sign ? noteName(play.midi, sign === 'b') : null
    return play ? [{ ...play, ...(named ? { label: named.name, sub: named.letter } : {}), ...(finger ? { finger: Number(finger) } : {}), ...(hold ? { hold: Number(hold) } : {}) }] : []
  })
}
