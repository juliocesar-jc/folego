import type { InstrumentId } from '../music/instrument.ts'
import TABLE from '../assets/som.json' with { type: 'json' }

export type BankId = 'gaita' | 'flauta' | 'escaleta' | 'violao' | 'banda' | 'sinais' | 'plateia'

export interface Piece {
  /** Onde começa dentro do arquivo do banco, em segundos. */
  at: number
  long: number
  midi?: number
  name?: string
  /** Trecho que se repete para a nota durar o quanto precisar. */
  loop?: number[]
  /** Acerto de volume em dB, para toda nota soar com a mesma força no ouvido. Vem de scripts/som/igualar.mjs. */
  trim?: number
}

interface Bank {
  buffer: AudioBuffer
  pieces: Piece[]
}

const table = TABLE as Record<BankId, Piece[]>
const ready = new Map<BankId, Bank>()
const loading = new Map<BankId, Promise<void>>()
/** Onde fica o estalo de referência no começo de cada arquivo. */
const MARK = 0.05

/** Cada navegador põe um atraso diferente ao abrir um MP3. O estalo do começo diz quanto. */
export function delayOf(samples: Float32Array, rate: number): number {
  let peak = 0
  let at = 0
  for (let i = 0; i < Math.min(samples.length, rate * 0.17); i++) {
    const v = Math.abs(samples[i]!)
    if (v > peak) [peak, at] = [v, i]
  }
  return at / rate - MARK
}

/** Baixa e abre um banco. Se não der, o som sintetizado continua valendo e a próxima vez tenta de novo. */
export function loadBank(id: BankId): Promise<void> {
  let job = loading.get(id)
  if (!job) {
    job = (async () => {
      const res = await fetch(`/som/v1/${id}.mp3`)
      if (!res.ok) throw new Error(String(res.status))
      // Um contexto à parte abre o arquivo antes do primeiro toque na tela.
      const buffer = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await res.arrayBuffer())
      const delay = delayOf(buffer.getChannelData(0), buffer.sampleRate)
      ready.set(id, { buffer, pieces: table[id].map((p) => ({ ...p, at: p.at + delay })) })
    })().catch(() => void loading.delete(id))
    loading.set(id, job)
  }
  return job
}

export const bank = (id: BankId): Bank | undefined => ready.get(id)

let current: InstrumentId = 'gaita'
export const timbre = () => current

/** O instrumento escolhido no app dá o som das melodias. */
export function setTimbre(id: InstrumentId) {
  current = id
}

const BAND: BankId[] = ['violao', 'banda']
export const WINDS: InstrumentId[] = ['gaita', 'flauta', 'escaleta']

/** Traz os sons com o app parado, para o primeiro toque já sair com o instrumento de verdade. */
export async function warmUp() {
  await Promise.all([loadBank(current), loadBank('sinais')])
  await Promise.all(BAND.map(loadBank))
  await Promise.all(WINDS.map(loadBank))
}

/** O instrumento vale a espera: ninguém quer ouvir outro timbre no lugar dele. A banda pode entrar depois. */
export function soundsReady(limit = 5000): Promise<unknown> {
  const wait = (ids: BankId[], ms: number) =>
    ids.every((id) => ready.has(id)) ? null : Promise.race([Promise.all(ids.map(loadBank)), new Promise((r) => setTimeout(r, ms))])
  return Promise.all([wait([current, 'sinais'], limit), wait(BAND, Math.min(limit, 1200))])
}

/** O som de um instrumento, já aberto. Falso se ele não chegar a tempo. */
export const bankReady = (id: BankId, limit: number): Promise<boolean> =>
  Promise.race([loadBank(id).then(() => ready.has(id)), new Promise<false>((ok) => setTimeout(() => ok(false), limit))])

/** O som gravado mais perto da nota pedida. */
export function nearest(pieces: Piece[], midi: number): Piece {
  let best = pieces[0]!
  for (const p of pieces) if (p.midi !== undefined && (best.midi === undefined || Math.abs(p.midi - midi) < Math.abs(best.midi - midi))) best = p
  return best
}

const turns = new Map<string, number>()

/** Um som pelo nome. Quando há mais de uma gravação, alterna: batida idêntica soa a máquina. */
export function named(pieces: Piece[], name: string): Piece | undefined {
  const takes = pieces.filter((p) => p.name === name)
  if (!takes.length) return undefined
  const turn = (turns.get(name) ?? 0) % takes.length
  turns.set(name, turn + 1)
  return takes[turn]
}
