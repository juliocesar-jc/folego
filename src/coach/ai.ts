import type { CoachAnswer, CoachFacts, CoachRequest, MelodyIdea, WorkoutIdea } from '../../shared/coach.ts'
import { findLessons, followsUp, toCoach } from './library.ts'
import { parseMarks } from '../lab/marks.ts'
import { parseReading } from '../reading/level.ts'
import { parseChoice } from '../jam/choice.ts'
import { drillsOf, jamsOf, lessonsOf, SKILLS, skillsOf, type SkillId } from '../content/lessons.ts'
import { SONGS } from '../content/songs.ts'
import type { Tune } from '../import/tune.ts'
import type { Arrangement } from '../music/arrange.ts'
import { buildInstrument, playOf, range, type Instrument } from '../music/instrument.ts'
import { pitch, pitchName, type SongNote } from '../music/song.ts'
import type { Settings } from '../store/db.ts'
import { isBlock, MAX_BLOCKS } from './blocks.ts'
import { weekStart, addDays } from './days.ts'
import { byReach, type Block, type Context } from './plan.ts'
import { allSkills, frequentMisses, playedOn, playerLevel, songReport, trainedDays } from './progress.ts'
import { knownSkills, needsOf } from './reach.ts'

const STATE = { new: 'ainda não treinou', training: 'em treino', mastered: 'dominada', review: 'hora de revisar' }

/** O resumo que acompanha cada pedido. Só músicas do catálogo: as adicionadas pela pessoa não saem daqui. */
export function factsOf({ attempts: every, practice, today, instrument: inst }: Context, { goal, minutes, lab, reading, jam }: Pick<Settings, 'goal' | 'minutes' | 'lab' | 'reading' | 'jam'>): CoachFacts {
  const attempts = every.filter((a) => playedOn(a) === inst.id)
  const trained = trainedDays(practice)
  const monday = weekStart(today)
  const inWeek = (from: string) => [...trained].filter((d) => d >= from && d < addDays(from, 7)).length
  const best = (id: string) => songReport(id, attempts, inst.id).record
  const played = new Set(attempts.flatMap((a) => (a.kind === 'song' ? [a.ref] : [])))
  return {
    instrument: inst.id, level: playerLevel(attempts, inst.id), minutes,
    week: { done: inWeek(monday), last: inWeek(addDays(monday, -7)), goal },
    skills: allSkills(attempts, today, inst.id).filter((s) => s.state !== 'new').slice(0, 40).map((s) => ({ name: SKILLS[s.id].name, state: STATE[s.state], recent: s.recent })),
    misses: frequentMisses(attempts, 6).map((m) => ({ note: m.tab.slice(0, 20), times: m.count })),
    songs: SONGS.filter((s) => played.has(s.id)).slice(0, 30).map((s) => ({ title: s.title, best: best(s.id) })),
    marks: marksOf(inst.id, { lab, reading, jam }),
  }
}

/** O que os treinos medidos já mostraram, em frases curtas. */
function marksOf(inst: Instrument['id'], { lab, reading, jam }: Pick<Settings, 'lab' | 'reading' | 'jam'>): string[] {
  const { bends, waves, attacks } = parseMarks(lab)
  const wave = waves[inst]
  const attack = attacks[inst]
  const read = parseReading(reading).levels[inst]
  const answer = parseChoice(jam).best[inst]
  return [
    ...(inst === 'gaita' ? Object.entries(bends).slice(0, 8).map(([tab, b]) => `Bend ${tab.slice(0, 8)}: segurou ${b.held.toFixed(1)} s, a ${Math.round(Math.abs(b.off))} centésimos da nota`) : []),
    ...(wave ? [`Vibrato: ${wave.rate.toFixed(1)} ondas por segundo, regularidade ${Math.round(wave.even * 100)}%`] : []),
    ...(attack ? [`Articulação igual e no tempo até ${attack} batidas por minuto`] : []),
    ...(read ? [`Leitura à primeira vista: nível ${read.level}`] : []),
    ...(answer ? [`Pergunta e resposta: chegou ao nível ${answer}`] : []),
  ]
}

const named = <T extends { id: string }>(list: T[], name: (x: T) => string) => list.map((x) => ({ id: x.id, name: name(x).slice(0, 120) }))

export const workoutOptions = (ctx: Context) => ({
  drill: named(drillsOf(ctx.instrument.id), (d) => `${SKILLS[d.skill as SkillId].name}: ${d.title}`).slice(0, 150),
  lesson: named(lessonsOf(ctx.instrument.id), (l) => l.title),
  // As mais ao alcance primeiro, sem as músicas da pessoa.
  song: named(byReach(ctx).filter((s) => !s.own).slice(0, 40), (s) => s.title),
  jam: named(jamsOf(ctx.instrument.id), (j) => j.name),
})

/** Transforma a ideia em blocos do app. O que não existir aqui fica de fora. */
export function blocksOf(idea: WorkoutIdea, inst: Instrument): Block[] {
  if (!Array.isArray(idea.blocks)) return []
  return idea.blocks.slice(0, MAX_BLOCKS).flatMap(({ kind, ref, mode, minutes }) => {
    const seconds = Math.round(Math.min(15, Math.max(0.5, Number(minutes) || 2)) * 60)
    const block = { kind, seconds, ...(ref ? { ref } : {}), ...(kind === 'song' ? { mode: mode ?? 'learn' } : {}) }
    return isBlock(block, inst.id) ? [block] : []
  })
}

/** Notas que a pessoa já treinou, na altura em que as músicas são escritas. */
export function melodyNotes({ attempts, instrument }: Context, settings: Pick<Settings, 'flute' | 'keys'>): string[] {
  const inst = buildInstrument(instrument.id, { harp: 'C', flute: settings.flute, keys: settings.keys })
  const known = new Set<SkillId>([...knownSkills(attempts), ...skillsOf(inst.id).filter((s) => attempts.some((a) => a.skill === s))])
  const [low, high] = range(inst)
  const notes: string[] = []
  for (let midi = low; midi <= high; midi++) {
    const play = playOf(inst, midi)
    if (!play) continue
    const needs = needsOf(inst, { notes: [{ ...play, start: 0, beats: 1 }] } as unknown as Arrangement, 60)
    // Na escaleta, sem passar o polegar, a mão alcança cinco teclas a partir do dó central.
    const reach = inst.id !== 'escaleta' || (known.has('e-polegar') ? midi >= 60 && midi <= 84 : midi >= 60 && midi <= 67)
    if (reach && needs.every((n) => known.has(n))) notes.push(pitchName(midi))
  }
  return notes.slice(0, 40)
}

/** Confere a melodia nota por nota. null quando não dá para tocar. */
export function tuneOf(idea: MelodyIdea, allowed: string[]): Tune | null {
  const { bpm, beatsPerBar, notes: list } = idea
  if (!Array.isArray(list) || list.length < 4 || list.length > 120 || ![2, 3, 4].includes(beatsPerBar)) return null
  let start = 0
  const notes: SongNote[] = []
  for (const { note, beats } of list) {
    if (!allowed.includes(note) || !(beats >= 0.25 && beats <= 8)) return null
    notes.push({ midi: pitch(note), start, beats })
    start += beats
  }
  if (start > 16 * beatsPerBar) return null
  return {
    title: String(idea.title ?? '').slice(0, 60) || 'Melodia do coach', author: 'Coach com IA', beatsPerBar,
    bpm: Math.min(120, Math.max(40, Math.round(Number(bpm)) || 80)), parts: [{ name: 'Melodia', notes }], chords: [],
  }
}

/** As lições que tratam do assunto. Uma pergunta curta de continuação leva junto a anterior. */
export const lessonsFor = (inst: Instrument['id'], asked: string, last = '') => {
  const found = findLessons(inst, asked, 4)
  return (found.length || !last || !followsUp(asked) ? found : findLessons(inst, `${last} ${asked}`, 4)).map(toCoach)
}

export async function askCoach(request: CoachRequest): Promise<CoachAnswer> {
  try {
    const r = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request) })
    if (r.status === 401 || r.status === 403) return { problem: 'off' }
    return r.ok ? ((await r.json()) as CoachAnswer) : { problem: 'busy' }
  } catch {
    return { problem: 'busy' }
  }
}
