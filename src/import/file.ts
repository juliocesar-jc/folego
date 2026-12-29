import { readAbc, splitAbc } from './abc.ts'
import { midiStart, readMidi } from './midi.ts'
import { decodeXml, readMusicXml, readMxl } from './musicxml.ts'
import { readText, type Pasted } from './text.ts'
import { ImportError, type Tune } from './tune.ts'

export const MAX_BYTES = 8 * 1024 * 1024

export type Loaded = { kind: 'tune'; tune: Tune } | { kind: 'text'; pasted: Pasted }

/** O que um arquivo tem dentro: quase sempre uma música; um livro em ABC tem muitas. */
export interface Tunes {
  format: 'midi' | 'score' | 'abc' | 'text'
  count: number
  /** Lê só a música pedida: em um livro grande, uma com erro não derruba as outras. */
  read: (index: number) => Loaded
}

const one = (format: Tunes['format'], loaded: Loaded): Tunes => ({ format, count: 1, read: () => loaded })
const isAbc = (text: string) => /^\s*X:\s*\d/m.test(text) && /^\s*K:/m.test(text)

function textTunes(text: string): Tunes {
  if (isAbc(text)) {
    const list = splitAbc(text.replace(/\r\n?/g, '\n'))
    return { format: 'abc', count: list.length, read: (i) => ({ kind: 'tune', tune: readAbc(list[i]!) }) }
  }
  return one('text', readAnyText(text))
}

/** Texto colado ou arquivo .txt: pode ser ABC, tablatura ou nomes de notas. */
export function readAnyText(text: string): Loaded {
  if (isAbc(text)) return { kind: 'tune', tune: readAbc(text) }
  const pasted = readText(text)
  if (!text.trim()) throw new ImportError('Não há nada escrito aqui.')
  if (pasted.midis.length === 1) throw new ImportError('Só achei uma nota. Uma música precisa de ao menos duas.')
  if (pasted.midis.length < 2) {
    throw new ImportError(pasted.guitar
      ? 'Isto é tablatura de violão, que o app não lê. Procure a de gaita, os nomes das notas ou um arquivo MIDI.'
      : 'Não reconheci notas neste texto. Tente linhas como “4 -4 5” ou “Dó Ré Mi”.')
  }
  return { kind: 'text', pasted }
}

/** Textos antigos do Windows não são UTF-8, e os acentos viriam quebrados. */
function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe || bytes[0] === 0xfe && bytes[1] === 0xff) return decodeXml(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

/** Abre pelo conteúdo, sem confiar na extensão. */
export async function openTunes(data: Blob): Promise<Tunes> {
  if (data.size > MAX_BYTES) throw new ImportError('Este arquivo é grande demais. O limite é 8 MB.')
  if (!data.size) throw new ImportError('Este arquivo está vazio.')
  const bytes = new Uint8Array(await data.arrayBuffer())
  const name = data instanceof File ? data.name : ''
  if (/\.pdf$/i.test(name) || String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-') throw new ImportError('PDF não dá para ler. Tire uma foto ou um print da partitura e use “Fotografar”.')
  if (/\.(mp3|m4a|aac|ogg|opus|wav|flac|webm)$/i.test(name)) throw new ImportError('Não consegui abrir este áudio. Ele pode estar incompleto ou em um formato que o navegador não conhece.')
  if (midiStart(bytes) >= 0) return one('midi', { kind: 'tune', tune: readMidi(bytes.buffer) })
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return one('score', { kind: 'tune', tune: await readMxl(data) })
  const text = decodeText(bytes)
  if (/<score-(partwise|timewise)/.test(text)) return one('score', { kind: 'tune', tune: readMusicXml(text) })
  if (/^\s*[<\u0000]/.test(text) || text.includes('\u0000')) throw new ImportError('Não conheço este formato. Use MIDI, MusicXML, ABC ou texto.')
  return textTunes(text)
}
