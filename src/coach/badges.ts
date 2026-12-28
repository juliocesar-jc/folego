import type { InstrumentId } from '../music/instrument.ts'
import { themesOf } from '../content/lessons.ts'
import { INSTRUMENT_IDS } from '../music/instrument.ts'
import { lessonStates, playedOn, starsFor, themeStates, trainedDays, type Attempt, type Practice, type Week } from './progress.ts'

export interface Badge {
  id: string
  name: string
  /** O que a pessoa fez, ou o que falta fazer. */
  text: string
  have: number
  need: number
}

interface History {
  attempts: Attempt[]
  practice: Practice[]
  weeks: Week[]
}

/** Maior sequência de semanas cumpridas. Semana pausada não soma nem quebra. */
export function bestStreak(weeks: Week[]): number {
  let [best, run] = [0, 0]
  for (const w of weeks) {
    if (w.met) best = Math.max(best, ++run)
    else if (!w.paused) run = 0
  }
  return best
}

/** Selos do progresso. Só contam o que já aconteceu: nenhum se perde depois de ganho. */
export function badges({ attempts, practice, weeks }: History): Badge[] {
  const days = trainedDays(practice).size
  const hours = Math.floor(practice.reduce((n, p) => n + p.seconds, 0) / 3600)
  const best = new Map<string, number>()
  for (const a of attempts) {
    if (a.kind === 'song' && a.mode === 'play' && !a.partial) best.set(a.ref, Math.max(best.get(a.ref) ?? 0, a.score))
  }
  const learned = [...best.values()].filter((s) => s >= 80).length
  const shining = [...best.values()].filter((s) => starsFor(s) === 3).length
  const played = new Set<InstrumentId>(attempts.map(playedOn)).size
  const times = (kind: Attempt['kind']) => attempts.filter((a) => a.kind === kind).length
  const staged = (stage: Attempt['stage']) => attempts.filter((a) => a.stage === stage && a.score >= 60).length
  const finished = (s: string) => s === 'done' || s === 'mastered'
  const lessons = INSTRUMENT_IDS.reduce((n, id) => n + [...lessonStates(attempts, id).values()].filter(finished).length, 0)
  const themes = INSTRUMENT_IDS.flatMap(themesOf).filter((t) => [...themeStates(attempts, t).values()].every(finished)).length
  const make = (id: string, name: string, text: string, have: number, need: number): Badge => ({ id, name, text, have: Math.min(have, need), need })
  return [
    make('som', 'Primeiro som', 'Fazer um exercício', attempts.length, 1),
    make('dia5', 'Pegou o ritmo', 'Treinar em 5 dias', days, 5),
    make('musica1', 'Primeira música', 'Aprender uma música inteira', learned, 1),
    make('semana1', 'Semana cheia', 'Cumprir a meta de uma semana', bestStreak(weeks), 1),
    make('estrela', 'Três estrelas', 'Tirar 95 ou mais em uma música', shining, 1),
    make('musica5', 'Repertório', 'Aprender 5 músicas', learned, 5),
    make('recital', 'Noite de estreia', 'Fazer um recital', staged('recital'), 1),
    make('dueto', 'Boa companhia', 'Tocar 5 vezes em dueto ou trio', staged('grupo'), 5),
    make('ouvido', 'Bom ouvido', 'Fazer 10 treinos de escuta', times('ear'), 10),
    make('livre', 'Sem partitura', 'Improvisar 5 vezes', times('jam'), 5),
    make('licoes', 'Degrau por degrau', 'Completar 25 lições', lessons, 25),
    make('tema', 'Quadro na parede', 'Terminar uma trilha por tema', themes, 1),
    make('dia20', 'Já é hábito', 'Treinar em 20 dias', days, 20),
    make('semana4', 'Um mês firme', 'Cumprir 4 semanas seguidas', bestStreak(weeks), 4),
    make('trio', 'Trio completo', 'Tocar os três instrumentos', played, 3),
    make('hora10', 'Dez horas', 'Somar 10 horas de treino', hours, 10),
    make('musica20', 'Roda de amigos', 'Aprender 20 músicas', learned, 20),
    make('dia100', 'Cem dias', 'Treinar em 100 dias', days, 100),
  ]
}
