import { exit } from './volume.ts'

const rooms = new WeakMap<BaseAudioContext, { input: GainNode; wet: GainNode }>()

/** Uma sala pequena de madeira: primeiras reflexões e uma cauda curta que escurece. */
function response(context: BaseAudioContext): AudioBuffer {
  const rate = context.sampleRate
  const length = Math.round(rate * 1.3)
  const buffer = context.createBuffer(2, length, rate)
  // Sempre a mesma sala: o acaso vem de uma conta fixa.
  let seed = 7
  const chance = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  for (let side = 0; side < 2; side++) {
    const out = buffer.getChannelData(side)
    let low = 0
    for (let i = 0; i < length; i++) {
      const t = i / rate
      // O agudo morre antes do grave, como em uma sala de verdade.
      const dark = 0.55 * Math.exp(-t * 3.2) + 0.05
      low += dark * (chance() - low)
      out[i] = low * Math.exp(-t * 5.2) * Math.min(1, t / 0.012)
    }
    for (const [ms, level] of side ? [[13, 0.5], [23, 0.34], [37, 0.22]] : [[11, 0.5], [19, 0.36], [41, 0.2]]) out[Math.round((ms! / 1000) * rate)]! += level! * 0.6
  }
  return buffer
}

/** Saída comum do app: um pouco de sala e um limite, para várias vozes juntas não estourarem. */
export function room(context: BaseAudioContext): AudioNode {
  let r = rooms.get(context)
  if (!r) {
    const input = context.createGain()
    const wet = context.createGain()
    wet.gain.value = 0.16
    const hall = context.createConvolver()
    hall.buffer = response(context)
    const limit = context.createDynamicsCompressor()
    limit.threshold.value = -9
    limit.knee.value = 8
    limit.ratio.value = 8
    limit.attack.value = 0.003
    limit.release.value = 0.16
    input.connect(limit)
    input.connect(hall).connect(wet).connect(limit)
    limit.connect(exit(context))
    r = { input, wet }
    rooms.set(context, r)
  }
  return r.input
}

/** Encerra um som sem estalo: baixa em um instante e só depois desliga. */
export function fadeOut(context: BaseAudioContext, node: GainNode, seconds = 0.05) {
  const now = context.currentTime
  node.gain.cancelScheduledValues(now)
  node.gain.setValueAtTime(node.gain.value, now)
  node.gain.linearRampToValueAtTime(0, now + seconds)
  setTimeout(() => node.disconnect(), seconds * 1000 + 60)
}
