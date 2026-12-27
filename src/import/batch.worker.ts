import { INDEX } from '../library/known.ts'
import { fetchSaved, TABLE } from '../library/saved.ts'
import type { Instrument } from '../music/instrument.ts'
import { readBatch, type Progress, type Source } from './batch.ts'
import { famousFrom, NOBODY } from './names.ts'

export interface Ask {
  sources: Source[]
  inst: Instrument
  skip: Set<string>
}

const post = (message: Progress | { kind: 'end' }) => self.postMessage(message)

self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  // Sem internet e sem cópia do índice, os nomes vêm só dos arquivos.
  const famous = await fetchSaved(INDEX, 'folego-catalogo', TABLE).then((t) => famousFrom(t.split('\n').filter(Boolean)), () => NOBODY)
  for await (const step of readBatch(data.sources, { inst: data.inst, famous, skip: data.skip })) post(step)
  post({ kind: 'end' })
}
