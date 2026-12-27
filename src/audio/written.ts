import { findBeats, onClick, type Beats } from './beats.ts'
import { contour, type Frame } from './contour.ts'
import { notesFrom, type Heard } from './melody.ts'

/** O pulso que a pessoa seguiu, quando cantou com metrônomo. */
export interface Click {
  /** Segundos por tempo. */
  beat: number
  /** Quando caiu o primeiro tempo, contado do começo da gravação. */
  zero: number
  beatsPerBar: number
}

export interface Request {
  samples: Float32Array<ArrayBuffer>
  rate: number
  click?: Click
}

/** Tudo que a tela precisa depois de escutar: as notas em segundos, em tempos, e a linha da voz. */
export interface Written extends Heard {
  beats: Beats
  frames: Pick<Frame, 'midi'>[]
}

export function writeDown({ samples, rate, click }: Request, onStep?: (done: number) => void): Written {
  const frames = contour(samples, rate, onStep)
  const heard = notesFrom(frames)
  const beats = click && heard.notes.length ? onClick(heard.notes, click.beat, click.zero, click.beatsPerBar) : findBeats(heard.notes)
  return { ...heard, beats, frames: frames.map(({ midi }) => ({ midi })) }
}
