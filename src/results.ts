import { buildHarp, HARP_KEYS, tab, type HarpKey } from './music/harmonica.ts'
import { score, TARGET_RATE, type TrialItem, type TrialKind } from './music/trial.ts'

export interface Result {
  kind: TrialKind
  items: TrialItem[]
  at: string
  sampleRate: number
  noise: number
}

export type Results = Partial<Record<HarpKey, Result>>

// Mudou o reconhecimento, muda a chave: resultados de versões diferentes não se somam.
const RESULTS = 'folego:prova-microfone:2'
const OLD_RESULTS = 'folego:prova-microfone'
const HARP = 'folego:gaita'

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Sem espaço ou armazenamento bloqueado: a prova continua, só não fica salva.
  }
}

export const loadResults = (): Results => read<Results>(RESULTS) ?? {}
export const loadOldResults = (): Results => read<Results>(OLD_RESULTS) ?? {}
export const saveResults = (r: Results) => write(RESULTS, r)
export const loadHarp = (): HarpKey => {
  const saved = read<HarpKey>(HARP)
  return saved && HARP_KEYS.includes(saved) ? saved : 'C'
}
export const saveHarp = (k: HarpKey) => write(HARP, k)

export function overall(results: Results) {
  const total = score(Object.values(results).flatMap((r) => r.items))
  const harps = HARP_KEYS.filter((k) => results[k]).length
  const rate = total.tried ? total.ok / total.tried : 0
  return { ...total, harps, rate, passed: harps === HARP_KEYS.length && rate >= TARGET_RATE }
}

export const percent = (rate: number) => `${Math.floor(rate * 100)}%`

/** Texto para colar na conversa, com o que ajuda a investigar falhas. */
export function report(results: Results, title = 'Fôlego, prova do microfone (versão 2)'): string {
  const sum = overall(results)
  const lines = HARP_KEYS.flatMap((key) => {
    const r = results[key]
    if (!r) return [`${buildHarp(key).label.letter}: não testada`]
    const s = score(r.items)
    const detail = r.items
      .filter((i) => i.outcome !== 'ok' || i.others.length > 0)
      .map((i) => {
        const what = { ok: 'reconhecida', missed: 'NÃO reconhecida', skipped: 'pulada' }[i.outcome ?? 'skipped']
        return `  ${tab(i)}: ${what}${i.others.length ? `, antes ouviu ${i.others.join(', ')}` : ''}`
      })
    const head = `${buildHarp(key).label.letter}: ${s.ok} de ${s.tried}${s.skipped ? `, ${s.skipped} puladas` : ''}`
    return [`${head} (${r.sampleRate} Hz, ruído ${r.noise.toFixed(4)})`, ...detail]
  })
  return [`${title}: ${sum.ok} de ${sum.tried} (${percent(sum.rate)})`, ...lines].join('\n')
}
