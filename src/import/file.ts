import { readAbc } from './abc.ts'
import { readMidi } from './midi.ts'
import { readMusicXml, readMxl } from './musicxml.ts'
import { readText, type Pasted } from './text.ts'
import { ImportError, type Tune } from './tune.ts'

const MAX_BYTES = 8 * 1024 * 1024

export type Loaded = { kind: 'tune'; tune: Tune } | { kind: 'text'; pasted: Pasted }

/** Texto colado ou arquivo .txt: pode ser ABC, tablatura ou nomes de notas. */
export function readAnyText(text: string): Loaded {
  if (/^\s*X:\s*\d/m.test(text) && /^\s*K:/m.test(text)) return { kind: 'tune', tune: readAbc(text) }
  const pasted = readText(text)
  if (pasted.midis.length < 2) throw new ImportError('Não reconheci notas neste texto. Tente linhas como “4 -4 5” ou “Dó Ré Mi”.')
  return { kind: 'text', pasted }
}

/** Abre o arquivo pelo conteúdo, sem confiar na extensão. */
export async function readFile(file: File): Promise<Loaded> {
  if (file.size > MAX_BYTES) throw new ImportError('Este arquivo é grande demais. O limite é 8 MB.')
  const buffer = await file.arrayBuffer()
  const start = String.fromCharCode(...new Uint8Array(buffer.slice(0, 4)))
  const tune = start === 'MThd' ? readMidi(buffer) : start.startsWith('PK') ? await readMxl(buffer) : null
  if (tune) return { kind: 'tune', tune: named(tune, file) }
  const text = new TextDecoder().decode(buffer)
  if (/<score-(partwise|timewise)/.test(text)) return { kind: 'tune', tune: named(readMusicXml(text), file) }
  if (/^\s*[<\u0000]/.test(text)) throw new ImportError('Não conheço este formato. Use MIDI, MusicXML, ABC ou texto.')
  return readAnyText(text)
}

const named = (tune: Tune, file: File): Tune => (tune.title.trim() ? tune : { ...tune, title: file.name.replace(/\.[^.]+$/, '') })
