import type { Request, Written } from './written.ts'

/** Escuta uma gravação sem travar a tela. `cancel` encerra a conta no meio. */
export function hearIt(request: Request, onStep: (done: number) => void): { result: Promise<Written>; cancel: () => void } {
  const worker = new Worker(new URL('./hear.worker.ts', import.meta.url), { type: 'module' })
  const result = new Promise<Written>((ok, fail) => {
    worker.onmessage = ({ data }: MessageEvent<{ done?: number; written?: Written }>) => {
      if (data.written) {
        ok(data.written)
        worker.terminate()
      } else onStep(data.done ?? 0)
    }
    worker.onerror = () => {
      fail(new Error('worker'))
      worker.terminate()
    }
  })
  worker.postMessage(request, [request.samples.buffer])
  return { result, cancel: () => worker.terminate() }
}
