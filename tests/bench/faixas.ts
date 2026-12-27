/**
 * Mede a escolha da melodia em MIDIs de banda.
 * Uso: node tests/bench/faixas.ts [pasta com .mid]
 * Sem pasta: bandas geradas com músicas do app. Com pasta: arquivos em que uma faixa só se chama Voice, Melody etc.;
 * a segunda conta apaga nomes e timbres, para ver quanto o app acerta só pelas notas.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { SONGS } from '../../src/content/songs.ts'
import { rankVoices, topLine } from '../../src/import/lead.ts'
import { readMidi } from '../../src/import/midi.ts'
import { melodyOf, type Part } from '../../src/import/tune.ts'
import { band, overlap } from './banda.ts'

const percent = (hits: boolean[]) => `${((100 * hits.filter(Boolean).length) / Math.max(1, hits.length)).toFixed(1)}% de ${hits.length}`
const bare = ({ notes }: Part): Part => ({ name: '', notes })

const folder = process.argv[2]
if (folder) {
  const [named, blind]: [boolean[], boolean[]] = [[], []]
  for (const file of readdirSync(folder).filter((f) => f.endsWith('.mid'))) {
    let parts: Part[]
    try {
      parts = readMidi(new Uint8Array(readFileSync(join(folder, file))).buffer).parts.filter((p) => p.notes.length > 2)
    } catch { continue }
    const sung = parts.filter((p) => /\b(vocals?|voice|melody|voz|vox|singer|voix|stimme|gesang)\b/i.test(p.name) && !/back|bass|zweite/i.test(p.name))
    if (parts.length < 2 || sung.length !== 1 || sung[0]!.notes.length < 16) continue
    named.push(rankVoices(parts)[0]!.part === sung[0])
    const plain = parts.map(bare)
    blind.push(plain.indexOf(rankVoices(plain)[0]!.part) === parts.indexOf(sung[0]!))
  }
  console.log(`Com nomes: ${percent(named)}. Só pelas notas: ${percent(blind)}.`)
} else {
  const songs = SONGS.filter((s) => s.notes.length > 30)
  for (const blind of [false, true]) {
    const hits: boolean[] = []
    const line: number[] = []
    songs.forEach((s, i) => {
      for (let turn = 0; turn < 6; turn++) {
        const b = band(s, songs[(i * 7 + 3) % songs.length]!, 9001 + i * 13 + turn * 977, blind)
        const best = rankVoices(readMidi(b.file.buffer).parts)[0]!.part
        const found = melodyOf(topLine(best.notes))
        const { recall, precision } = overlap(found, b.truth)
        hits.push(overlap(best.notes, b.truth).recall > 0.9)
        if (b.merged && hits.at(-1)) line.push((2 * recall * precision) / Math.max(0.01, recall + precision))
      }
    })
    console.log(`${blind ? 'Sem nomes' : 'Com nomes'}: ${percent(hits)}. Linha de cima, quando vem com acordes: ${Math.round((100 * line.reduce((a, b) => a + b, 0)) / line.length)}% de acerto por nota.`)
  }
}
