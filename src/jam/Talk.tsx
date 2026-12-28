import type { CSSProperties, Ref } from 'react'
import { playOf, type Instrument } from '../music/instrument.ts'
import type { Answer, OwnAnswer } from './answer.ts'
import type { Played } from './events.ts'
import type { Ground, Phrase } from './phrases.ts'

export type Phase = 'conte' | 'ouça' | 'toque' | 'veja'

export interface Result {
  played: Played[]
  graded: Answer | null
  own: OwnAnswer | null
  good: boolean
}

const rightIn = (a: Answer) => a.verdicts.filter((v) => v === 'ok' || v === 'off').length

/** O que se lê de longe quando a resposta acaba. */
export function headline(r: Result | null, phrase: Phrase): [string, string | null] {
  if (!r) return ['Veja', null]
  if (!r.played.length) return ['Silêncio', null]
  if (r.own) return r.good ? ['Coube!', null] : ['Quase', null]
  const right = rightIn(r.graded!)
  if (r.good) return right === phrase.notes.length ? ['Isso!', null] : ['Boa!', `${right} de ${phrase.notes.length} notas`]
  return [`${right} de ${phrase.notes.length}`, 'notas']
}

/** Uma frase que ajuda na próxima vez: o que mudar, e não quanto errou. */
export function verdict(r: Result, phrase: Phrase, own: boolean): string {
  if (!r.played.length) return own ? 'Não ouvi nada. Duas notas já são uma resposta.' : 'Não ouvi nada. A frase vai tocar de novo.'
  if (r.own) {
    const { notes, inside, rested } = r.own
    if (notes < 2) return 'Uma nota só. Tente duas ou três.'
    if (!r.good) return `${inside} de ${notes} notas na escala. As que combinam estão acesas.`
    return `${inside === notes ? 'Tudo' : `${inside} de ${notes} notas`} na escala${rested ? ', e com um final de verdade.' : '. Termine numa nota mais firme para fechar a ideia.'}`
  }
  const { verdicts, matched, octave } = r.graded!
  const at = verdicts.findIndex((v) => v === 'wrong' || v === 'missed')
  if (at < 0) return verdicts.every((v) => v === 'ok') ? 'Igual à pergunta.' : 'As notas estão certas. O ritmo é que fugiu um pouco.'
  if (verdicts[at] === 'missed') return `Faltou a ${at + 1}ª nota.`
  const high = r.played[matched[at]!]!.midi - octave < phrase.notes[at]!.play.midi
  return `A ${at + 1}ª nota é mais ${high ? 'aguda' : 'grave'} que a sua.`
}

interface Props {
  ref: Ref<HTMLDivElement>
  phrase: Phrase
  ground: Ground
  inst: Instrument
  /** As alturas e os nomes já podem aparecer. */
  open: boolean
  phase: Phase
  beat: number
  result: Result | null
  live: Played[]
  /** Segundos por semínima. */
  spb: number
  own: boolean
}

/** A conversa em uma linha do tempo: a pergunta na metade de cá, a resposta na de lá, na mesma altura. */
export function Talk({ ref, phrase, ground, inst, open, phase, beat, result, live, spb, own }: Props) {
  const long = phrase.bars * 4
  const played = result?.played ?? live
  const octave = result?.graded?.octave ?? 0
  const heights = [...phrase.notes.map((n) => n.play.midi), ...played.map((n) => n.midi - octave), ground.pool[ground.home]!.midi]
  // Um passo de tom não pode parecer um abismo: a régua mostra pelo menos uma sexta.
  const spare = Math.max(0, 9 - (Math.max(...heights) - Math.min(...heights))) / 2
  const [low, high] = [Math.min(...heights) - spare, Math.max(...heights) + spare]
  const y = (midi: number) => ((high - midi) / (high - low)) * 100
  const place = (from: number, beats: number, midi: number | null): CSSProperties => ({ left: `${(from / long) * 100}%`, width: `${(beats / long) * 100}%`, '--y': midi === null ? 50 : y(midi) } as CSSProperties)
  const offset = result?.graded?.offset ?? 0
  const answerOf = (i: number) => result?.graded?.matched.indexOf(i) ?? -1
  return (
    <div className="talk" ref={ref} data-phase={phase} data-long={phrase.bars > 1 || phrase.notes.some((n) => n.beats < 1)}>
      <section aria-label="Pergunta">
        <h2>Pergunta</h2>
        <ol>
          {phrase.notes.map((n, i) => {
            const come = phase !== 'conte' && (phase !== 'ouça' || n.start < beat + 1)
            return <li key={i} className={`say-note ${open ? 'open' : ''} ${come ? 'come' : ''}`} style={{ ...place(n.start, n.beats, open ? n.play.midi : null), transitionDelay: phase === 'ouça' && !open ? `${(n.start % 1) * spb}s` : '0s' }}><span>{open ? n.play.label : ''}</span></li>
          })}
          {phase === 'ouça' && <li className="talk-head" aria-hidden="true" />}
        </ol>
      </section>
      <section aria-label="Sua resposta">
        <h2>{own ? 'Sua resposta, do seu jeito' : 'Sua resposta'}</h2>
        <ol>
          {result && !own && phrase.notes.map((n, i) => <li key={`g${i}`} className={`say-note ghost ${result.graded!.verdicts[i]}`} style={place(n.start, n.beats, n.play.midi)} />)}
          {played.map((n, i) => {
            const of = answerOf(i)
            const v = own ? (result ? 'ok' : '') : of >= 0 ? result!.graded!.verdicts[of] : result ? 'extra' : ''
            const play = playOf(inst, n.midi, ground.flavour === 'blues')
            const from = (n.from - offset) / spb
            return <li key={i} className={`say-note open come yours ${v}`} style={place(Math.max(-0.12, from), Math.min(long - from, Math.max(0.3, (n.to - n.from) / spb)), n.midi - octave)}><span>{play?.label ?? '?'}</span></li>
          })}
          {phase === 'toque' && <li className="talk-head" aria-hidden="true" />}
        </ol>
      </section>
    </div>
  )
}
