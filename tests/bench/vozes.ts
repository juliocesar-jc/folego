// Quanto o app acerta com gente de verdade cantando. Uso: node tests/bench/vozes.ts PASTA [ajuste|prova] [-v]
// PASTA é o Vocadito aberto (https://zenodo.org/records/5578807, CC BY 4.0): 40 trechos, cada um anotado por duas pessoas.
// Os ímpares servem para regular o motor; os pares, só para a prova.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { contour, type Frame } from '../../src/audio/contour.ts'
import { notesFrom } from '../../src/audio/melody.ts'

export interface Note { midi: number; from: number; to: number }
const median = (v: number[]) => v.toSorted((a, b) => a - b)[v.length >> 1] ?? 0

export function wav(path: string): { samples: Float32Array; rate: number } {
  const b = readFileSync(path)
  const at = b.indexOf('data') + 8
  const samples = new Float32Array((b.length - at) >> 1)
  for (let i = 0; i < samples.length; i++) samples[i] = b.readInt16LE(at + i * 2) / 32768
  return { samples, rate: b.readUInt32LE(24) }
}

export const written = (path: string): Note[] => readFileSync(path, 'utf8').trim().split('\n').map((l) => {
  const [at, hz, long] = l.split(',').map(Number) as [number, number, number]
  return { midi: 69 + 12 * Math.log2(hz / 440), from: at, to: at + long }
})

/**
 * Acerto (F1): a nota começa no lugar e tem a altura certa em relação às vizinhas.
 * Quem canta sozinho escorrega de tom, e o app escreve a melodia, não a frequência.
 */
export function match(want: Note[], got: Note[], late = 0.13) {
  const pairs: [number, number][] = []
  let j = 0
  want.forEach((n, i) => {
    while (j < got.length && got[j]!.from < n.from - late) j++
    if (j < got.length && Math.abs(got[j]!.from - n.from) <= late) pairs.push([i, j++])
  })
  const gap = pairs.map(([i, k]) => got[k]!.midi - want[i]!.midi)
  const right = gap.filter((g, i) => Math.abs(g - median(gap.slice(Math.max(0, i - 4), i + 5))) < 0.6).length
  return { f: (2 * right) / (want.length + got.length || 1), onset: (2 * pairs.length) / (want.length + got.length || 1), pitch: right / (pairs.length || 1), extra: got.length / want.length, pairs }
}

export interface Clip { id: number; frames: Frame[]; a: Note[]; b: Note[] }
export function clips(dir: string, set: 'ajuste' | 'prova'): Clip[] {
  mkdirSync(`${dir}/contornos`, { recursive: true })
  return Array.from({ length: 40 }, (_, i) => i + 1).filter((id) => (id % 2 === 1) === (set === 'ajuste')).map((id) => {
    // O contorno é a parte demorada e quase não muda: fica guardado ao lado dos áudios.
    const kept = `${dir}/contornos/${id}.json`
    if (!existsSync(kept)) {
      const { samples, rate } = wav(`${dir}/Audio/vocadito_${id}.wav`)
      writeFileSync(kept, JSON.stringify(contour(samples, rate)))
    }
    const notes = (who: string) => written(`${dir}/Annotations/Notes/vocadito_${id}_notes${who}.csv`)
    return { id, frames: JSON.parse(readFileSync(kept, 'utf8')) as Frame[], a: notes('A1'), b: notes('A2') }
  })
}

if (process.argv[1]?.endsWith('vozes.ts')) {
  const [dir, set = 'ajuste'] = process.argv.slice(2)
  const all = clips(dir!, set as 'ajuste').map((c) => {
    const { notes, trust } = notesFrom(c.frames)
    const [x, y, people] = [match(c.a, notes), match(c.b, notes), match(c.a, c.b)]
    if (process.argv.includes('-v')) console.log(`${String(c.id).padStart(3)}  app ${(50 * (x.f + y.f)).toFixed(0)}  entre pessoas ${(100 * people.f).toFixed(0)}  notas ${notes.length} de ${c.a.length}/${c.b.length}  começo ${(50 * (x.onset + y.onset)).toFixed(0)}  altura ${(50 * (x.pitch + y.pitch)).toFixed(0)}  confiança ${trust.toFixed(2)}`)
    return { app: (x.f + y.f) / 2, people: people.f, onset: (x.onset + y.onset) / 2, pitch: (x.pitch + y.pitch) / 2, extra: (x.extra + y.extra) / 2, trust }
  })
  const mean = (get: (r: (typeof all)[number]) => number) => (all.reduce((n, r) => n + get(r), 0) / all.length)
  console.log(`${set}: app ${(100 * mean((r) => r.app)).toFixed(1)}%, duas pessoas entre si ${(100 * mean((r) => r.people)).toFixed(1)}%, começo ${(100 * mean((r) => r.onset)).toFixed(1)}%, altura ${(100 * mean((r) => r.pitch)).toFixed(1)}%, notas ${mean((r) => r.extra).toFixed(2)} por nota escrita, confiança ${mean((r) => r.trust).toFixed(2)}`)
}
