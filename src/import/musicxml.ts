import type { Chord, SongNote } from '../music/song.ts'
import { ImportError, type Part, type Tune } from './tune.ts'
import { unzip } from './zip.ts'

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const text = (el: Element | null | undefined, selector: string) => el?.querySelector(selector)?.textContent?.trim() ?? ''

export async function readMxl(data: ArrayBuffer): Promise<Tune> {
  const files = await unzip(data)
  const container = files.get('META-INF/container.xml')
  const path = container ? /full-path="([^"]+)"/.exec(new TextDecoder().decode(container))?.[1] : undefined
  const name = path && files.has(path) ? path : [...files.keys()].find((f) => /\.(musicxml|xml)$/i.test(f) && !f.startsWith('META-INF'))
  if (!name) throw new ImportError('Não encontrei a partitura dentro deste arquivo.')
  return readMusicXml(new TextDecoder().decode(files.get(name)))
}

/** Lê a primeira voz de cada parte. Repetições tocam uma vez só, com a última casa. */
export function readMusicXml(source: string): Tune {
  const doc = new DOMParser().parseFromString(source, 'application/xml')
  const root = doc.documentElement
  if (doc.querySelector('parsererror') || !root.matches('score-partwise')) {
    throw new ImportError(root.matches('score-timewise') ? 'Salve a partitura no formato "partwise" e tente de novo.' : 'Este arquivo não é uma partitura MusicXML.')
  }
  const names = new Map([...doc.querySelectorAll('score-part')].map((p) => [p.id || p.getAttribute('id')!, text(p, 'part-name')]))
  let bpm = 0
  let meter: [number, number] | null = null
  let chords: Chord[] = []
  const parts: Part[] = []
  for (const [index, part] of [...root.querySelectorAll(':scope > part')].entries()) {
    const voices = new Map<string, SongNote[]>()
    const symbols: Chord[] = []
    let divisions = 1
    let shift = 0
    let barStart = 0
    let firstEnding = false
    const measures = [...part.querySelectorAll(':scope > measure')]
    const hasSecond = measures.some((m) => /[2-9]/.test(m.querySelector('ending[type=start]')?.getAttribute('number') ?? ''))
    for (const [i, measure] of measures.entries()) {
      const starts = measure.querySelector('ending[type=start]')?.getAttribute('number')
      if (starts) firstEnding = hasSecond && starts.startsWith('1')
      const skipping = firstEnding
      if (measure.querySelector('ending:is([type=stop], [type=discontinue])')) firstEnding = false
      if (skipping) continue
      let at = 0
      let longest = 0
      for (const el of measure.children) {
        const length = Number(text(el, ':scope > duration') || 0) / divisions
        if (el.matches('attributes')) {
          divisions = Number(text(el, 'divisions')) || divisions
          // Instrumentos transpositores: usa a altura que soa.
          const move = el.querySelector('transpose')
          if (move) shift = Number(text(move, 'chromatic') || 0) + 12 * Number(text(move, 'octave-change') || 0)
          const beats = Number(text(el, 'time > beats'))
          if (beats && !meter) meter = [beats, Number(text(el, 'time > beat-type')) || 4]
        } else if (el.matches('backup')) at -= length
        else if (el.matches('forward')) at += length
        else if (el.matches('direction, sound')) {
          const sound = el.matches('sound') ? el : el.querySelector('sound')
          bpm ||= Number(sound?.getAttribute('tempo') ?? 0)
        } else if (el.matches('harmony')) {
          const step = text(el, 'root-step')
          const alter = Number(text(el, 'root-alter') || 0)
          const kind = text(el, 'kind')
          if (step) symbols.push({ name: step + (alter > 0 ? '#' : alter < 0 ? 'b' : '') + (/^minor/.test(kind) ? 'm' : '') + (/dominant|minor-seventh/.test(kind) ? '7' : ''), start: barStart + at, beats: 0 })
        } else if (el.matches('note')) {
          if (el.querySelector(':scope > grace, :scope > cue')) continue
          const chord = el.querySelector(':scope > chord') !== null
          const start = chord ? Math.max(0, at - length) : at
          if (!chord) at += length
          longest = Math.max(longest, at)
          const step = text(el, 'pitch > step')
          if (!step) continue
          const midi = (Number(text(el, 'pitch > octave')) + 1) * 12 + STEP[step]! + Math.round(Number(text(el, 'pitch > alter') || 0)) + shift
          const voice = text(el, ':scope > voice') || '1'
          const list = voices.get(voice) ?? []
          voices.set(voice, list)
          const tied = [...el.querySelectorAll(':scope > tie')].some((t) => t.getAttribute('type') === 'stop')
          const before = tied ? list.findLast((n) => n.midi === midi) : undefined
          if (before) before.beats += length
          else list.push({ midi, start: barStart + start, beats: length })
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
    const name = names.get(part.getAttribute('id') ?? '') || `Parte ${index + 1}`
    let n = 0
    for (const notes of voices.values()) parts.push({ name: voices.size > 1 ? `${name}, voz ${++n}` : name, notes })
  }
  if (!parts.some((p) => p.notes.length)) throw new ImportError('Esta partitura não tem notas.')
  const [top, bottom] = meter ?? [4, 4]
  const composer = [...doc.querySelectorAll('identification > creator')].find((c) => c.getAttribute('type') === 'composer')
  return {
    title: text(root, 'work > work-title') || text(root, 'movement-title') || text(root, 'credit > credit-words'),
    author: composer?.textContent?.trim() ?? '', bpm: bpm || 100, beatsPerBar: (top * 4) / bottom,
    ...(bottom === 8 && top % 3 === 0 && top > 3 ? { pulse: 1.5 } : {}), parts, chords: chords.filter((c) => c.beats > 0),
  }
}
