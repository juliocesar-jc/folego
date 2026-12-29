import { expect, it } from 'vitest'
import { BAROQUE_KEYS, cardIn, checkIn, nameIn, sourceIn, tipIn } from '../src/content/barroca.ts'
import { allLessonsOf, drillsOf } from '../src/content/lessons.ts'
import { fingering } from '../src/music/recorder.ts'

const lessons = allLessonsOf('flauta')

it('cada trecho da barroca troca um texto que existe nas lições', () => {
  const titles = lessons.flatMap((l) => l.cards.map((c) => c.title))
  const checks = lessons.flatMap((l) => l.checklist)
  for (const t of BAROQUE_KEYS.cards) expect(titles.filter((x) => x === t), t).toHaveLength(1)
  for (const t of BAROQUE_KEYS.checks) expect(checks, t).toContain(t)
  for (const t of BAROQUE_KEYS.tips) expect(drillsOf('flauta').map((d) => d.id), t).toContain(t)
})

it('quem tem a barroca não lê instrução de germânica', () => {
  for (const l of lessons) {
    for (const c of l.cards) expect(`${cardIn(c, true).title} ${cardIn(c, true).text}`, l.id).not.toMatch(/germânic[ao](?! têm)/)
    for (const c of l.checklist) expect(checkIn(c, true)).not.toMatch(/5, 6 e 7/)
    expect(nameIn(`${l.goal} ${l.video}`, true), l.id).not.toMatch(/germânica|quatro dedos/)
    expect(sourceIn(l.source, true)?.name ?? '', l.id).not.toMatch(/tabela germânica/)
  }
  for (const d of drillsOf('flauta')) expect(tipIn(d.id, d.tip, true)).not.toMatch(/germânica/)
})

it('os textos dizem os furos que o desenho mostra', () => {
  // Polegar, depois os sete furos.
  expect(fingering('german', 82)).toEqual([1, 1, 0, 1, 1, 0, 0, 0])
  expect(fingering('baroque', 77)).toEqual([1, 1, 1, 1, 1, 0, 1, 1])
  expect(fingering('baroque', 78)).toEqual([1, 1, 1, 1, 0, 1, 1, 0])
  // O Fá agudo barroco não repete o grave.
  expect(fingering('baroque', 89)).toEqual([0.5, 1, 1, 1, 1, 0, 1, 0])
})
