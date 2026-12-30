import { spectrumDb } from './spectrum.ts'

/** Por quanto tempo um som da banda ainda pode estar chegando ao microfone, em milissegundos: atraso do aparelho e eco da sala. */
const LINGER = 320
/** Quanto acima do esperado da banda um som precisa estar para ser da pessoa, em dB. */
const MARGIN = 13
/** Parte do som que precisa sobrar sem a banda para existir alguém tocando. */
const OWN = 0.5
/** Antes disto ainda não dá para saber quanto da banda volta, em milissegundos de banda soando. */
const LEARN = 1000
/** Até aqui, aprende depressa. Depois, um salto grande é a pessoa na mesma nota da banda, e não a caixa. */
const SETTLE = 2000
/** Abaixo disto a banda não chega a soar, em dB. */
const FAINT = -30
const BANDS = 14
const [LOW, HIGH] = [110, 8000]

/**
 * Sem fone, a banda sai da caixa e entra no microfone junto com a pessoa. O app sabe o que a banda tocou:
 * aprende quanto disso volta em cada região do som e apaga do que ouviu, antes de procurar a nota.
 */
export class Leak {
  private past: { at: number; db: Float32Array }[] = []
  private expected: Float32Array | null = null
  /** Do que sai para o que volta, em dB, por região. Cada caixa e cada sala têm o seu. */
  private gain = new Array<number>(BANDS).fill(NaN)
  private edges: number[] = []
  private heardFor = 0
  private last = NaN
  /** O volume da caixa em que o app aprendeu, e o que vem aí. */
  private level = NaN
  private quieter = Infinity
  /** De 0 a 1: quanta força do som sobrou depois de apagar a banda. */
  share = 1

  /** Há alguém tocando além da banda? */
  get mine(): boolean {
    return !this.expected || (this.heardFor >= LEARN && this.share >= OWN)
  }

  /** O que a banda está tocando neste instante. */
  play(samples: Float32Array, now: number, level = 1) {
    this.follow(level, now)
    // Antes da primeira nota da banda, tudo o que se ouve é da pessoa.
    if (!this.expected && samples.every((v) => v === 0)) return
    if (!Number.isNaN(this.last)) this.heardFor += Math.min(100, now - this.last)
    this.last = now
    this.past.push({ at: now, db: spectrumDb(samples) })
    while (this.past[0]!.at < now - LINGER) this.past.shift()
    const long = this.past[0]!.db.length
    const top = this.expected?.length === long ? this.expected.fill(-Infinity) : new Float32Array(long).fill(-Infinity)
    for (const { db } of this.past) for (let i = 1; i < long - 1; i++) {
      // Uma faixa para cada lado: a caixa e a sala borram um pouco a altura.
      const v = Math.max(db[i - 1]!, db[i]!, db[i + 1]!)
      if (v > top[i]!) top[i] = v
    }
    this.expected = top
  }

  /** Mexeram no volume da caixa: o que volta muda na mesma medida, sem reaprender do zero. */
  private follow(level: number, now: number) {
    if (Number.isNaN(this.level)) this.level = level
    if (level === this.level) {
      this.quieter = Infinity
      return
    }
    if (level < this.level) {
      // O som mais alto ainda está chegando ao microfone.
      this.quieter = Math.min(this.quieter, now + LINGER)
      if (now < this.quieter) return
    }
    this.quieter = Infinity
    // Do mudo, ou tão baixo que a banda nem chegava ao microfone, não há o que ajustar: aprende de novo.
    if (this.level === 0 || level === 0 || (level > this.level && this.gain.every(Number.isNaN))) {
      this.gain.fill(NaN)
      this.heardFor = 0
    } else this.gain = this.gain.map((g) => g + 20 * Math.log10(level / this.level))
    this.level = level
  }

  /** Apaga do som ouvido o que a banda explica. Altera e devolve o mesmo espectro. */
  clean(db: Float32Array, sampleRate: number): Float32Array {
    const { expected } = this
    if (!expected || expected.length !== db.length) return db
    const binHz = sampleRate / (db.length * 2)
    this.edges = Array.from({ length: BANDS + 1 }, (_, b) => Math.min(db.length - 1, Math.round((LOW * (HIGH / LOW) ** (b / BANDS)) / binHz)))
    const quiet = db.subarray(this.edges[0], this.edges[BANDS]).toSorted()[(this.edges[BANDS]! - this.edges[0]!) >> 1]!
    let [kept, gone] = [0, 0]
    for (let b = 0; b < BANDS; b++) {
      const [from, to] = [this.edges[b]!, this.edges[b + 1]!]
      let peak = -Infinity
      for (let i = from; i < to; i++) if (expected[i]! > peak) peak = expected[i]!
      if (peak < FAINT) {
        for (let i = from; i < to; i++) kept += 10 ** (db[i]! / 10)
        continue
      }
      const ratios: number[] = []
      for (let i = from; i < to; i++) if (expected[i]! > peak - 12) ratios.push(db[i]! - expected[i]!)
      // A pessoa ocupa poucas faixas de cada região: a do meio ainda é a banda.
      const ratio = ratios.sort((x, y) => x - y)[ratios.length >> 1]!
      const known = this.gain[b]!
      // Sobe mais depressa do que desce: errar para mais só exige tocar um pouco mais forte.
      this.gain[b] = Number.isNaN(known) ? ratio : known + (ratio <= known ? 0.02 : ratio > known + MARGIN && this.heardFor > SETTLE ? 0.004 : 0.06) * Math.max(-12, Math.min(12, ratio - known))
      const gain = this.gain[b]! + MARGIN
      for (let i = from; i < to; i++) {
        const power = 10 ** (db[i]! / 10)
        if (db[i]! >= expected[i]! + gain) kept += power
        else {
          gone += power
          if (db[i]! > quiet) db[i] = quiet
        }
      }
    }
    this.share = kept / (kept + gone || 1)
    return db
  }
}
