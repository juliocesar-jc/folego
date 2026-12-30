/** Volumes deste aparelho, de 0 a 1. O metrônomo no meio soa como foi gravado: dali para cima, ele passa à frente da música. */
export interface Levels {
  all: number
  click: number
}
export const LEVELS: Levels = { all: 1, click: 0.5 }

let levels = LEVELS
const doors = new WeakMap<BaseAudioContext, GainNode>()
let live: { context: BaseAudioContext; door: GainNode } | null = null

/** O ouvido sente a metade do volume bem abaixo da metade da onda. */
export const gainOf = (level: number) => level * level
/** Quanto do som do app chega à caixa agora, de 0 a 1. */
export const loudness = () => gainOf(levels.all)
/** Quanto multiplicar cada clique do metrônomo. */
export const clickGain = () => levels.click * 2

export function setLevels(next: Levels) {
  levels = next
  live?.door.gain.setTargetAtTime(gainOf(next.all), live.context.currentTime, 0.03)
}

/** A única saída do app: tudo o que soa passa por aqui, para o volume valer para tudo. */
export function exit(context: BaseAudioContext): AudioNode {
  let door = doors.get(context)
  if (!door) {
    door = context.createGain()
    door.gain.value = gainOf(levels.all)
    door.connect(context.destination)
    doors.set(context, door)
    live = { context, door }
  }
  return door
}
