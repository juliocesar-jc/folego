import { Back } from '../components/Back.tsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cue } from '../audio/cues.ts'
import { dailyPlan, describeBlock, goalOf, type Plan } from '../coach/plan.ts'
import { badges } from '../coach/badges.ts'
import { picks } from '../coach/picks.ts'
import { DAY_SECONDS, songReport, trainedDays, weeks } from '../coach/progress.ts'
import { Icon } from '../components/Icon.tsx'
import { Prop } from '../components/Prop.tsx'
import { Medal } from '../components/Medal.tsx'
import { CountUp, Party } from '../components/Party.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { lessonById } from '../content/lessons.ts'
import { everySong, songById } from '../content/songs.ts'
import { Exercise } from '../practice/Exercise.tsx'
import { taskOf, ungraded, type Outcome } from '../practice/task.ts'
import { readUnfinished, saveUnfinished, type Done } from '../practice/unfinished.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { back, swap } from '../router.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'
import { LessonFlow } from './LessonPage.tsx'
import { DayNote } from '../components/DayNote.tsx'
import { clock } from './Today.tsx'

/** O treino inteiro, bloco por bloco, sem precisar voltar ao menu. Sem plano, continua o que parou no meio. */
export function Session({ plan: chosen }: { plan: Plan | null }) {
  const { settings, coach, today, instrument: { id: inst } } = useStore()
  const [saved] = useState(() => (chosen ? null : readUnfinished(today, inst)))
  // O plano do dia muda conforme o progresso; o treino em andamento, não.
  const [plan] = useState(() => chosen ?? saved?.plan ?? dailyPlan(coach, settings.minutes))
  const [index, setIndex] = useState(saved?.index ?? 0)
  const [done, setDone] = useState<Done[]>(saved?.done ?? [])
  const [opened] = useState(Date.now)
  const since = saved?.since ?? opened
  const spent = useCallback(() => (saved?.spent ?? 0) + (Date.now() - opened) / 1000, [saved, opened])
  const blockStart = useRef(performance.now())
  const [asking, setAsking] = useState(false)
  const block = plan.blocks[index]
  useWakeLock(block !== undefined)
  usePracticeClock(plan.silent, block !== undefined)

  useEffect(() => {
    blockStart.current = performance.now()
  }, [index])
  useEffect(() => {
    if (index > 0) picks.delete(inst + today)
    const keep = () => saveUnfinished(index > 0 && index < plan.blocks.length ? { day: today, inst, plan, index, done, since, spent: spent() } : null)
    keep()
    return keep
  }, [index, done, plan, today, inst, since, spent])

  const next = useCallback((o: Outcome | null) => {
    setDone((d) => [...d, { block: block!, score: o && taskOf(block!) && !ungraded(taskOf(block!)!) ? o.score : null }])
    setIndex((i) => i + 1)
  }, [block])

  if (!block) return <Closing done={done} since={since} seconds={spent()} />

  const header = (
    <>
      <Back label="Sair do treino" leave onClick={() => setAsking(true)} />
      <ol className="segments" aria-label={`Bloco ${index + 1} de ${plan.blocks.length}: ${describeBlock(block).title}`}>
        {plan.blocks.map((_, i) => <li key={i} className={i < index ? 'past' : i === index ? 'now' : ''} />)}
      </ol>
      <span className="chip">{describeBlock(block).title}</span>
    </>
  )
  const task = taskOf(block)
  const timeLeft = () => block.seconds - (performance.now() - blockStart.current) / 1000
  const nextLabel = index + 1 < plan.blocks.length ? 'Continuar' : 'Terminar'

  return (
    <>
      {task
        ? <Exercise key={index} task={task} header={header} nextLabel={nextLabel} onNext={next} onSkip={() => setIndex(index + 1)} timeLeft={timeLeft} reps={'reps' in block ? block.reps : undefined} />
        : <LessonFlow key={index} lesson={lessonById('ref' in block ? block.ref : '')!} header={header} nextLabel={nextLabel} onNext={next} />}
      {asking && (
        <Sheet title="Parar por aqui?" onClose={() => setAsking(false)}>
          <p>O tempo que você já treinou fica guardado{settings.goal ? ' e conta para a meta a partir de 5 minutos' : ''}.{index > 0 && ' Hoje ainda dá para continuar deste bloco.'}</p>
          <div className="actions">
            <button className="primary" autoFocus onClick={() => setAsking(false)}>Continuar treinando</button>
            <button className="quiet" onClick={() => { setAsking(false); setIndex(index + 1) }}>Pular este bloco</button>
            <button className="quiet" onClick={() => back()}>Sair</button>
          </div>
        </Sheet>
      )}
    </>
  )
}

function Closing({ done, since, seconds }: { done: Done[]; since: number; seconds: number }) {
  const { practice, settings, today, attempts, coach, instrument: { id: inst } } = useStore()
  const trained = trainedDays(practice)
  // O relógio grava em pedaços: os últimos segundos podem ainda não ter chegado.
  const counted = trained.has(today) || seconds >= DAY_SECONDS
  const week = weeks(trained, settings.goal, settings.pauses, today, 1)[0]!
  const before = attempts.filter((a) => a.at < since)
  const learned = everySong().find((s) => songReport(s.id, attempts, inst).learned && !songReport(s.id, before, inst).learned)
  const scored = done.filter((d) => d.score !== null)
  // O que este treino rendeu: medalhas que não estavam lá quando ele começou.
  const [won] = useState(() => {
    const at = (from: number) => {
      const p = practice.filter((x) => x.at < from)
      return badges({ attempts: attempts.filter((a) => a.at < from), practice: p, weeks: weeks(trainedDays(p), settings.goal, settings.pauses, today, 104) }).filter((b) => b.have >= b.need)
    }
    const had = new Set(at(since).map((b) => b.id))
    return at(Infinity).filter((b) => !had.has(b.id))
  })
  useEffect(() => void cue(won.length ? 'medalha' : week.met ? 'recorde' : 'feito'), [won, week.met])
  return (
    <main className="closing field-band">
      {counted && <Party pieces={week.met ? 80 : 44} />}
      <div className="closing-text">
        <h1>{!counted ? 'Um bom começo' : week.met ? 'Meta da semana cumprida!' : 'Treino feito'}</h1>
        <p>
          {clock(Math.max(60, Math.round(seconds / 60) * 60))} de treino. {!counted ? `O dia conta para a meta a partir de ${DAY_SECONDS / 60} minutos.` : week.met ? `Foram ${week.done} dias nesta semana.` : `Você tem ${week.done} de ${settings.goal} treinos na semana.`}
        </p>
        <ol className="punches" aria-hidden="true">{Array.from({ length: Math.max(settings.goal, week.done) }, (_, i) => <li key={i} className={i < week.done ? 'on' : ''}>{i < week.done && <Icon name="check" />}</li>)}</ol>
        {learned && <p><strong>{learned.title} entrou no seu repertório.</strong> A próxima meta é {songById(goalOf(coach)).title}.</p>}
        <DayNote day={today} ask="Como foi?" />
        <div className="actions">
          <button className="primary" onClick={() => back()}>Concluir</button>
          {learned && <button className="quiet" onClick={() => swap(`musica/${learned.id}/recital`)}>Fazer o recital</button>}
          <button className="quiet" onClick={() => swap('progresso')}>Ver progresso</button>
        </div>
      </div>
      <div className="closing-side">
        {won.length > 0
          ? <ul className="won">{won.slice(0, 3).map((b, i) => <li key={b.id} style={{ '--i': i } as React.CSSProperties}><Medal of={b.id} got /><strong>{b.name}</strong><small>Medalha nova</small></li>)}</ul>
          : <Prop of="trofeu" />}
        {scored.length > 0 && (
          <ul className="summary">
            {scored.map((d, i) => <li key={i} style={{ '--part': d.score! / 100, '--i': i } as React.CSSProperties}><span>{describeBlock(d.block).title}</span><b><CountUp to={d.score!} /></b></li>)}
          </ul>
        )}
      </div>
    </main>
  )
}
