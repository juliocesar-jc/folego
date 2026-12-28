import { getAudio } from './context.ts'
import { deafen } from './microphone.ts'
import { chime, hit } from './synth.ts'

/** Os momentos do app que têm som. */
export type Cue = 'toque' | 'gosto' | 'certo' | 'quase' | 'feito' | 'estrela' | 'recorde' | 'medalha'

/** Sininhos de cada momento: nota, instante em segundos e força. Tudo na mesma escala, para dois sons seguidos combinarem. */
const BELLS: Record<Cue, [midi: number, at: number, gain: number][]> = {
  toque: [],
  gosto: [[88, 0, 0.3], [91, 0.07, 0.34]],
  certo: [[79, 0, 0.34], [84, 0.09, 0.4]],
  quase: [[67, 0, 0.26]],
  feito: [[72, 0, 0.36], [79, 0.12, 0.42]],
  estrela: [[84, 0, 0.36]],
  recorde: [[72, 0, 0.36], [76, 0.1, 0.36], [79, 0.2, 0.4], [84, 0.32, 0.5], [88, 0.32, 0.26]],
  medalha: [[60, 0, 0.36], [67, 0.04, 0.32], [76, 0.14, 0.36], [79, 0.26, 0.36], [84, 0.4, 0.46], [91, 0.55, 0.26]],
}
const WOOD: Cue[] = ['toque', 'gosto']

let on = true
/** Liga e desliga os sons do app. O metrônomo e as músicas não passam por aqui. */
export const setCues = (value: boolean) => void (on = value)

export const cuesOn = () => on

/** Toca o som de um momento. `step` sobe a nota: a terceira estrela soa mais alto que a primeira. */
export async function cue(of: Cue, step = 0) {
  if (!on) return
  const context = await getAudio()
  const now = context.currentTime + 0.01
  // O microfone não pode achar que o sininho foi a pessoa escolhendo um botão com o instrumento.
  const long = Math.max(0.05, ...BELLS[of].map(([, at]) => at + 1.1))
  deafen(long * 1000)
  if (WOOD.includes(of)) hit(context, 'sinais', 'toque', { when: now, gain: 0.5 })
  const up = [0, 4, 7, 12][step] ?? 12
  for (const [midi, at, gain] of BELLS[of]) chime(context, midi + up, { when: now + at, gain })
}
