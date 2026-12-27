import type { SongNote } from '../music/song.ts'
import { ImportError, type Part, type Tune } from './tune.ts'

class Reader {
  at: number
  private view: DataView
  constructor(view: DataView, at = 0) {
    this.view = view
    this.at = at
  }
  u8 = () => this.view.getUint8(this.at++)
  u16 = () => (this.u8() << 8) | this.u8()
  u32 = () => this.u16() * 65536 + this.u16()
  text(n: number) {
    const bytes = new Uint8Array(this.view.buffer, this.view.byteOffset + this.at, n)
    this.at += n
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    } catch {
      return new TextDecoder('latin1').decode(bytes)
    }
  }
  /** Número de tamanho variável. */
  length() {
    let n = 0
    for (let i = 0; i < 4; i++) {
      const b = this.u8()
      n = (n << 7) | (b & 127)
      if (b < 128) return n
    }
    return n
  }
}

const DRUMS = 9

export function readMidi(data: ArrayBuffer): Tune {
  try {
    return read(data)
  } catch (e) {
    if (e instanceof ImportError) throw e
    throw new ImportError('Este arquivo MIDI está incompleto ou danificado.')
  }
}

/** O MIDI pode vir dentro de um RIFF, como nos arquivos .rmi. */
export const midiStart = (head: Uint8Array): number => {
  const text = String.fromCharCode(...head.subarray(0, 24))
  return text.startsWith('MThd') ? 0 : text.startsWith('RIFF') && text.slice(8, 12) === 'RMID' && text.slice(20, 24) === 'MThd' ? 20 : -1
}

const MOST_NOTES = 120_000
const clean = (s: string) => s.replace(/\p{Cc}/gu, ' ').trim()

function read(data: ArrayBuffer): Tune {
  const from = midiStart(new Uint8Array(data))
  if (from < 0) throw new ImportError('Este arquivo não é um MIDI.')
  const r = new Reader(new DataView(data, from))
  r.text(4)
  const header = r.u32()
  const start = r.at
  r.u16()
  const count = r.u16()
  const division = r.u16()
  if (!division) throw new ImportError('Este arquivo MIDI está incompleto ou danificado.')
  if (division & 0x8000) throw new ImportError('Este MIDI usa tempo de vídeo, que o app não lê.')
  r.at = start + header

  const parts: Part[] = []
  let title = ''
  let bpm = 0
  let total = 0
  const meters: Meter[] = []
  /** Onde cada sílaba da letra cai: a voz que canta junto é a melodia. */
  const words: number[] = []
  /** Arquivos de karaokê dizem o nome e o artista em linhas que começam com @T. */
  const tags: string[] = []
  for (let t = 0; t < count && r.at < data.byteLength - from; t++) {
    const id = r.text(4)
    const size = r.u32()
    const end = r.at + size
    if (id !== 'MTrk') {
      r.at = end
      continue
    }
    const channels = new Map<number, Part>()
    const open = new Map<number, number>()
    const force: number[] = []
    const programs: number[] = []
    let name = ''
    let tick = 0
    let status = 0
    const close = (key: number) => {
      const from = open.get(key)
      if (from === undefined) return
      open.delete(key)
      const channel = key >> 8
      if (channel === DRUMS) return
      const part = channels.get(channel) ?? { name: '', notes: [], ...(programs[channel] === undefined ? {} : { program: programs[channel] }), loud: 0 }
      channels.set(channel, part)
      if (++total > MOST_NOTES) throw new ImportError('Este MIDI é grande demais para o app.')
      part.loud! += force[key & 0xfff]!
      part.notes.push({ midi: key & 255, start: from / division, beats: Math.max(0.05, (tick - from) / division) })
    }
    while (r.at < end) {
      tick += r.length()
      const first = r.u8()
      // Alguns programas repetem o estado mesmo depois de um evento de texto.
      if (first >= 0x80 && first < 0xf0) status = first
      else if (first < 0x80) r.at--
      if (first === 0xff) {
        const type = r.u8()
        const n = r.length()
        const next = r.at + n
        if (type === 3) name ||= clean(r.text(n))
        else if (type === 5 || type === 1) {
          const text = r.text(n)
          if (/^@T/.test(text)) tags.push(clean(text.slice(2)))
          else if (/\p{L}/u.test(text) && !/^[@%[(]/.test(text) && (type === 5 || tick > 0)) words.push(tick / division)
        } else if (type === 0x51 && !bpm) bpm = 60_000_000 / ((r.u8() << 16) | r.u16())
        else if (type === 0x58) meters.push({ at: tick / division, top: r.u8(), bottom: 2 ** r.u8() })
        r.at = next
        continue
      }
      if (first === 0xf0 || first === 0xf7) {
        r.at += r.length()
        continue
      }
      const kind = status >> 4
      const key = ((status & 15) << 8) | r.u8()
      if (kind === 12) programs[status & 15] ??= key & 127
      if (kind === 12 || kind === 13) continue
      const velocity = r.u8()
      if (kind !== 8 && kind !== 9) continue
      close(key)
      if (kind !== 9 || !velocity) continue
      open.set(key, tick)
      force[key] = velocity
    }
    r.at = end
    // Com notas e outras faixas depois, o nome é do instrumento, não da música.
    if (t === 0 && (!channels.size || count === 1)) title = name
    let i = 0
    for (const part of channels.values()) {
      parts.push({ ...part, loud: part.loud! / part.notes.length, name: `${name || `Faixa ${parts.length + 1}`}${channels.size > 1 ? ` (${++i})` : ''}`, notes: part.notes.toSorted((a, b) => a.start - b.start) })
    }
  }
  if (!parts.length) throw new ImportError('Este MIDI não tem notas.')
  const { top, bottom, lead } = mainMeter(meters, parts.reduce((end, p) => p.notes.reduce((e, n) => Math.max(e, n.start + n.beats), end), 0))
  if (words.length > 8) for (const p of parts) p.sung = together(p.notes, words)
  for (const p of parts) for (const n of p.notes) n.start += lead
  return {
    title: tags[0] || title, author: '', ...(tags[1] ? { artist: tags[1] } : {}), bpm: bpm || 100, beatsPerBar: (top * 4) / bottom,
    ...(bottom === 8 && top % 3 === 0 && top > 3 ? { pulse: 1.5 } : {}), parts, chords: [],
  }
}

/** Fração das sílabas que caem junto de uma nota, descontando as notas que sobram. */
function together(notes: SongNote[], words: number[]): number {
  const starts = new Set(notes.map((n) => Math.round(n.start * 16)))
  const hits = words.filter((w) => [0, 1, -1].some((d) => starts.has(Math.round(w * 16) + d))).length
  return (hits / words.length) * Math.min(1, (1.6 * words.length) / Math.max(1, starts.size))
}

interface Meter {
  at: number
  top: number
  bottom: number
}

/** O compasso que dura mais. Programas de partitura marcam a anacruse como um compasso menor antes dele. */
function mainMeter(meters: Meter[], end: number): Meter & { lead: number } {
  const list = meters.toSorted((a, b) => a.at - b.at)
  const span = new Map<string, number>()
  list.forEach((m, i) => {
    const key = `${m.top}/${m.bottom}`
    span.set(key, (span.get(key) ?? 0) + (list[i + 1]?.at ?? Math.max(end, m.at)) - m.at)
  })
  const name = [...span].toSorted((a, b) => b[1] - a[1])[0]?.[0]
  const main = list.find((m) => `${m.top}/${m.bottom}` === name) ?? { at: 0, top: 4, bottom: 4 }
  const per = (main.top * 4) / main.bottom
  const over = main.at % per
  return { ...main, lead: over > 0.01 && per - over > 0.01 ? per - over : 0 }
}
