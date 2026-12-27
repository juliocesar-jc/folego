/**
 * Mede o reconhecimento em condições parecidas com as de uma sala.
 * Uso: node tests/bench/run.ts [amostras por nota] [--detalhe]
 * FOLEGO_SRC aponta para outra versão de src, para comparar.
 */
import { fork } from 'node:child_process'
import type { Heard } from '../../src/audio/listener.ts'
import { buildHarp, HARP_KEYS, tab, type HarpKey } from '../../src/music/harmonica.ts'
import { describeHeard } from '../../src/music/trial.ts'
import { CONDITIONS, scene } from './scenarios.ts'

const RATE = 48000
type Row = { name: string; rates: Record<string, string>; ok: number; count: number; misses: string[] }

async function measure(name: string, repeat: number): Promise<Row> {
  const { Listener, WINDOW } = (await import(`${process.env.FOLEGO_SRC ?? '../../src'}/audio/listener.ts`)) as
    typeof import('../../src/audio/listener.ts')
  const condition = CONDITIONS[name]!
  const wantTwo = condition.leak > -6
  const row: Row = { name, rates: {}, ok: 0, count: 0, misses: [] }
  for (const key of HARP_KEYS as HarpKey[]) {
    const harp = buildHarp(key)
    let ok = 0
    let count = 0
    harp.notes.forEach((note, i) => {
      for (let r = 0; r < repeat; r++) {
        const sound = scene(key, note, condition, 7919 * (r + 1) + i * 131 + key.charCodeAt(0) * 17)
        const audio = new Float32Array(WINDOW + sound.length)
        audio.set(sound, WINDOW)
        const listener = new Listener({ id: 'gaita', harp }, 0.05 * 10 ** (-condition.snr / 20) * 0.9)
        let first: Heard | undefined
        for (let end = WINDOW; end <= audio.length && !first; end += 1600) {
          first = listener.push(audio.subarray(end - WINDOW, end), RATE, (end / RATE) * 1000).steady ?? undefined
        }
        count++
        if (wantTwo ? first?.kind === 'two' : first?.kind === 'note' && first.midi === note.midi) ok++
        else row.misses.push(`${key} ${tab(note)} -> ${first ? describeHeard(first) : 'nada'}`)
      }
    })
    row.rates[key] = `${Math.round((100 * ok) / count)}%`
    row.ok += ok
    row.count += count
  }
  return row
}

const reply = process.send?.bind(process) as ((row: Row) => void) | undefined
if (reply) {
  reply(await measure(process.argv[2]!, Number(process.argv[3])))
  process.disconnect?.()
} else {
  const repeat = process.argv[2] ?? '3'
  // Um processo por condição: elas não dependem umas das outras.
  const rows = await Promise.all(
    Object.keys(CONDITIONS).map(
      (name) => new Promise<Row>((done) => fork(process.argv[1]!, [name, repeat]).once('message', (m) => done(m as Row))),
    ),
  )
  console.table(Object.fromEntries(rows.map((r) => [r.name, { ...r.rates, total: `${((100 * r.ok) / r.count).toFixed(1)}%` }])))
  if (process.argv.includes('--detalhe')) for (const r of rows) console.log(`${r.name}: ${r.misses.slice(0, 14).join(' | ')}`)
}
