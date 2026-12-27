import type { Instrument } from '../music/instrument.ts'
import type { Failed, Found, Progress, Source } from './batch.ts'
import type { Ask } from './batch.worker.ts'

/** Um arquivo que passa disto travou o leitor: ele recomeça sem esse arquivo. */
const STUCK = 20_000

export interface Reading {
  done: number
  total: number
  path: string
  found: Found[]
  failed: Failed[]
  /** Arquivos de outro tipo, como fotos e PDF. */
  skipped: number
  full: boolean
  over: boolean
}
export const NOTHING: Reading = { done: 0, total: 0, path: '', found: [], failed: [], skipped: 0, full: false, over: false }

/** Lê o lote fora da tela. Avisa no máximo cinco vezes por segundo, venham quantas músicas vierem. */
export function startReading(sources: Source[], inst: Instrument, tell: (r: Reading) => void) {
  let now = NOTHING
  let found: Found[] = []
  const failed = new Map<string, Failed>()
  const skip = new Set<string>()
  let worker: Worker
  let alarm: ReturnType<typeof setTimeout> | undefined

  const flush = () => {
    now = { ...now, found: [...found], failed: [...failed.values()] }
    tell(now)
  }
  const rhythm = setInterval(flush, 200)
  const stop = () => {
    clearTimeout(alarm)
    clearInterval(rhythm)
    worker.terminate()
  }
  const finish = () => {
    stop()
    now = { ...now, done: now.total, path: '', over: true }
    flush()
  }
  /** O arquivo da vez derrubou ou travou o leitor. */
  const recover = () => {
    worker.terminate()
    if (!now.path) return finish()
    failed.set(now.path, { path: now.path, why: 'Demorou demais para abrir.' })
    skip.add(now.path)
    open()
  }
  const watch = () => {
    clearTimeout(alarm)
    alarm = setTimeout(recover, STUCK)
  }
  const hear = (p: Progress | { kind: 'end' }) => {
    watch()
    if (p.kind === 'end') return finish()
    if (p.kind === 'found') found.push(p.found)
    else if (p.kind === 'failed') {
      failed.set(p.failed.path, p.failed)
      skip.add(p.failed.path)
    } else if (p.kind === 'skipped') now = { ...now, skipped: p.files }
    else if (p.kind === 'full') now = { ...now, full: true }
    else {
      if (now.path && now.path !== p.path) skip.add(now.path)
      now = { ...now, done: Math.max(now.done, p.done), total: Math.max(now.total, p.total), path: p.path }
    }
  }
  function open() {
    // Um livro interrompido no meio não volta: o que já saiu dele vale.
    found.forEach((f) => skip.add(f.path))
    worker = new Worker(new URL('./batch.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Progress | { kind: 'end' }>) => hear(data)
    worker.onerror = recover
    worker.postMessage({ sources, inst, skip } satisfies Ask)
    watch()
  }
  open()
  return {
    /** Fica com o que já leu. */
    finish,
    /** Joga tudo fora, ao sair da tela. */
    drop: () => {
      stop()
      found = []
    },
  }
}

/** Título e artista de um arquivo só. O índice de músicas é grande: procurar nele fora da tela não a deixa travar. */
export function nameOf(source: Source, inst: Instrument): Promise<{ title: string; author: string } | null> {
  return new Promise((ok) => {
    const late = setTimeout(() => { reading.drop(); ok(null) }, STUCK)
    const reading = startReading([source], inst, ({ found, over }) => {
      if (!found[0] && !over) return
      clearTimeout(late)
      ok(found[0] ? { title: found[0].song.title, author: found[0].song.author } : null)
      if (!over) reading.drop()
    })
  })
}
