import { parseTab } from './harmonica.ts'
import { playOf, spotPlay, type Instrument, type Play } from './instrument.ts'
import { pitch } from './song.ts'

export interface DrillNote extends Play {
  /** Tempo de som limpo para valer, em ms. Sem valor, basta a nota se firmar. */
  hold?: number
}

/** "4 -4*1500" na gaita e "C4@1 E4@3*900" nos outros viram notas do instrumento. */
export function playsOf(inst: Instrument, text: string): DrillNote[] {
  return text.trim().split(/\s+/).filter(Boolean).flatMap((token) => {
    const [body, hold] = token.split('*') as [string, string?]
    const [name, finger] = body.split('@') as [string, string?]
    const spot = inst.id === 'gaita' ? parseTab(name) : null
    const play = inst.id === 'gaita' ? spot && spotPlay(inst.harp, spot) : playOf(inst, pitch(name))
    return play ? [{ ...play, ...(finger ? { finger: Number(finger) } : {}), ...(hold ? { hold: Number(hold) } : {}) }] : []
  })
}
