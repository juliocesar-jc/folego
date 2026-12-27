import type { Chord, SongNote } from '../music/song.ts'
import { ImportError, type Part, type Tune } from './tune.ts'
import { kid, kids, readXml, textAt, type El } from './xml.ts'
import { unzip } from './zip.ts'

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export async function readMxl(data: Blob): Promise<Tune> {
  const files = await unzip(data, /\.(xml|musicxml)$/i)
  const container = files.get('META-INF/container.xml')
  const path = container ? /full-path="([^"]+)"/.exec(new TextDecoder().decode(container))?.[1] : undefined
  const name = path && files.has(path) ? path : [...files.keys()].find((f) => !f.startsWith('META-INF'))
  if (!name) throw new ImportError('Não encontrei a partitura dentro deste arquivo.')
  return readMusicXml(decodeXml(files.get(name)!))
}

/** Alguns programas gravam em UTF-16: a marca no começo do arquivo diz. */
export const decodeXml = (bytes: Uint8Array) => new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8').decode(bytes)

/** Uma lista de compassos por parte, nas duas formas que o formato permite. */
function partsOf(root: El): { id: string; measures: El[] }[] {
  if (root.name === 'score-partwise') return kids(root, 'part').map((p) => ({ id: p.attrs.id ?? '', measures: kids(p, 'measure') }))
  if (root.name !== 'score-timewise') throw new ImportError('Este arquivo não é uma partitura MusicXML.')
  const parts = new Map<string, El[]>()
  for (const measure of kids(root, 'measure')) {
    for (const p of kids(measure, 'part')) {
      const id = p.attrs.id ?? ''
      if (!parts.has(id)) parts.set(id, [])
      parts.get(id)!.push(p)
    }
  }
  return [...parts].map(([id, measures]) => ({ id, measures }))
}

/** Lê a primeira voz de cada parte. Repetições tocam uma vez só, com a última casa. */
export function readMusicXml(source: string): Tune {
  const root = readXml(source.replace(/^\ufeff/, ''))
  const scores = partsOf(root)
  const about = new Map(kids(kid(root, 'part-list'), 'score-part').map((p) => [p.attrs.id, p]))
  let bpm = 0
  let meter: [number, number] | null = null
  let chords: Chord[] = []
  const parts: Part[] = []
  for (const [index, { id, measures }] of scores.entries()) {
    const voices = new Map<string, SongNote[]>()
    const words = new Map<string, number>()
    const symbols: Chord[] = []
    let divisions = 1
    let shift = 0
    let barStart = 0
    let firstEnding = false
    const endings = (measure: El) => kids(measure, 'barline').flatMap((b) => kids(b, 'ending'))
    const startOf = (measure: El) => endings(measure).find((e) => e.attrs.type === 'start')?.attrs.number
    const hasSecond = measures.some((m) => /[2-9]/.test(startOf(m) ?? ''))
    for (const [i, measure] of measures.entries()) {
      const starts = startOf(measure)
      if (starts) firstEnding = hasSecond && starts.startsWith('1')
      const skipping = firstEnding
      if (endings(measure).some((e) => e.attrs.type === 'stop' || e.attrs.type === 'discontinue')) firstEnding = false
      if (skipping) continue
      let at = 0
      let longest = 0
      for (const el of measure.children) {
        const length = Number(textAt(el, 'duration') || 0) / divisions
        if (el.name === 'attributes') {
          divisions = Number(textAt(el, 'divisions')) || divisions
          // Instrumentos transpositores: usa a altura que soa.
          const move = kid(el, 'transpose')
          if (move) shift = Number(textAt(move, 'chromatic') || 0) + 12 * Number(textAt(move, 'octave-change') || 0)
          const beats = Number(textAt(el, 'time', 'beats'))
          if (beats && !meter) meter = [beats, Number(textAt(el, 'time', 'beat-type')) || 4]
        } else if (el.name === 'backup') at -= length
        else if (el.name === 'forward') at += length
        else if (el.name === 'direction' || el.name === 'sound') {
          const sound = el.name === 'sound' ? el : kid(el, 'sound')
          bpm ||= Number(sound?.attrs.tempo ?? 0)
        } else if (el.name === 'harmony') {
          const step = textAt(el, 'root', 'root-step')
          const alter = Number(textAt(el, 'root', 'root-alter') || 0)
          const kind = textAt(el, 'kind')
          if (step) symbols.push({ name: step + (alter > 0 ? '#' : alter < 0 ? 'b' : '') + (/^minor/.test(kind) ? 'm' : '') + (/dominant|minor-seventh/.test(kind) ? '7' : ''), start: barStart + at, beats: 0 })
        } else if (el.name === 'note') {
          if (kid(el, 'grace') || kid(el, 'cue')) continue
          const chord = kid(el, 'chord') !== undefined
          const start = chord ? Math.max(0, at - length) : at
          if (!chord) at += length
          longest = Math.max(longest, at)
          const step = STEP[textAt(el, 'pitch', 'step')]
          if (step === undefined) continue
          const midi = (Number(textAt(el, 'pitch', 'octave')) + 1) * 12 + step + Math.round(Number(textAt(el, 'pitch', 'alter') || 0)) + shift
          const voice = textAt(el, 'voice') || '1'
          const list = voices.get(voice) ?? []
          voices.set(voice, list)
          if (kid(el, 'lyric')) words.set(voice, (words.get(voice) ?? 0) + 1)
          const tied = kids(el, 'tie').some((t) => t.attrs.type === 'stop')
          const before = tied ? list.findLast((n) => n.midi === midi) : undefined
          if (before) before.beats += length
          else if (length > 0) list.push({ midi, start: barStart + start, beats: length })
        }
      }
      const per = meter ? (meter[0] * 4) / meter[1] : 4
      // Anacruse: o primeiro compasso incompleto vira pausa mais as notas.
      if (i === 0 && longest > 0 && longest < per - 0.01) {
        const lead = per - longest
        for (const n of [...voices.values()].flat()) n.start += lead
        for (const c of symbols) c.start += lead
        barStart = per
      } else barStart += Math.max(longest, i === 0 ? per : 0) || per
    }
    symbols.forEach((c, i) => { c.beats = Math.max(0, (symbols[i + 1]?.start ?? barStart) - c.start) })
    if (symbols.length > chords.length) chords = symbols
    const score = about.get(id)
    const name = textAt(score, 'part-name') || `Parte ${index + 1}`
    const program = Number(textAt(score, 'midi-instrument', 'midi-program'))
    let n = 0
    for (const [voice, notes] of voices) {
      parts.push({
        name: voices.size > 1 ? `${name}, voz ${++n}` : name, notes, ...(program ? { program: program - 1 } : {}),
        ...(words.has(voice) ? { sung: words.get(voice)! / Math.max(1, notes.length) } : {}),
      })
    }
  }
  if (!parts.some((p) => p.notes.length)) throw new ImportError('Esta partitura não tem notas.')
  const [top, bottom] = meter ?? [4, 4]
  const credits = kid(root, 'identification')
  const composer = kids(credits, 'creator').find((c) => c.attrs.type === 'composer')
  return {
    title: textAt(root, 'work', 'work-title') || textAt(root, 'movement-title') || textAt(root, 'credit', 'credit-words'),
    author: composer?.text.trim() ?? '', bpm: bpm || 100, beatsPerBar: (top * 4) / bottom,
    ...(bottom === 8 && top % 3 === 0 && top > 3 ? { pulse: 1.5 } : {}), parts, chords: chords.filter((c) => c.beats > 0),
  }
}
