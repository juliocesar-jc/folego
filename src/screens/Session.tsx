import { useCallback, useEffect, useRef, useState } from 'react'
import { describeBlock, goalOf, type Block, type Plan } from '../coach/plan.ts'
import { songReport, trainedDays, weeks } from '../coach/progress.ts'
import { Icon } from '../components/Icon.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { lessonById } from '../content/lessons.ts'
import { everySong, songById } from '../content/songs.ts'
import { Exercise } from '../practice/Exercise.tsx'
import { taskOf, ungraded, type Outcome } from '../practice/task.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { go } from '../router.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'
import { LessonFlow } from './LessonPage.tsx'
import { clock } from './Today.tsx'

interface Done {
  block: Block
  score: number | null
}

/** O treino inteiro, bloco por bloco, sem precisar voltar ao menu. */
export function Session({ plan: chosen }: { plan: Plan }) {
  // O plano do dia muda conforme o progresso; o treino em andamento, não.
  const [plan] = useState(chosen)
  const [index, setIndex] = useState(0)
  const [done, setDone] = useState<Done[]>([])
  const [started] = useState(Date.now)
  const blockStart = useRef(performance.now())
  const [asking, setAsking] = useState(false)
  const block = plan.blocks[index]
  const { settings } = useStore()
  useWakeLock(block !== undefined)
  usePracticeClock(plan.silent, block !== undefined)

  useEffect(() => {
    blockStart.current = performance.now()
  }, [index])

  const next = useCallback((o: Outcome | null) => {
    setDone((d) => [...d, { block: block!, score: o && taskOf(block!) && !ungraded(taskOf(block!)!) ? o.score : null }])
    setIndex((i) => i + 1)
  }, [block])

  if (!block) return <Closing plan={plan} done={done} since={started} seconds={(Date.now() - started) / 1000} />

  const header = (
    <>
      <button className="round" aria-label="Sair do treino" onClick={() => setAsking(true)}><Icon name="close" /></button>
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
        ? <Exercise key={index} task={task} header={header} nextLabel={nextLabel} onNext={next} timeLeft={timeLeft} reps={'reps' in block ? block.reps : undefined} />
        : <LessonFlow key={index} lesson={lessonById('ref' in block ? block.ref : '')!} header={header} nextLabel={nextLabel} onNext={next} />}
      {asking && (
        <Sheet title="Parar por aqui?" onClose={() => setAsking(false)}>
          <p>O tempo que você já treinou fica guardado{settings.goal ? ' e conta para a meta a partir de 5 minutos' : ''}.</p>
          <div className="actions">
            <button className="primary" autoFocus onClick={() => setAsking(false)}>Continuar treinando</button>
            <button className="quiet" onClick={() => { setAsking(false); setIndex(index + 1) }}>Pular este bloco</button>
            <button className="quiet" onClick={() => go('')}>Sair</button>
          </div>
        </Sheet>
      )}
    </>
  )
}

function Closing({ plan, done, since, seconds }: { plan: Plan; done: Done[]; since: number; seconds: number }) {
  const { practice, settings, today, attempts, coach, instrument: { id: inst } } = useStore()
  const week = weeks(trainedDays(practice), settings.goal, settings.pauses, today, 1)[0]!
  const before = attempts.filter((a) => a.at < since)
  const learned = everySong().find((s) => songReport(s.id, attempts, inst).learned && !songReport(s.id, before, inst).learned)
  const scored = done.filter((d) => d.score !== null)
  return (
    <main className="calibrate closing velvet">
      <h1>{week.met ? 'Meta da semana cumprida!' : 'Treino feito'}</h1>
      <p>
        {clock(Math.max(60, Math.round(seconds / 60) * 60))} de {plan.title.toLowerCase()}. {week.met ? `Foram ${week.done} dias nesta semana.` : `Você tem ${week.done} de ${settings.goal} treinos na semana.`}
      </p>
      {scored.length > 0 && (
        <ul className="summary">
          {scored.map((d, i) => <li key={i}><span>{describeBlock(d.block).title}</span><b>{d.score}</b></li>)}
        </ul>
      )}
      {learned && <p><strong>{learned.title} entrou no seu repertório.</strong> A próxima meta é {songById(goalOf(coach)).title}.</p>}
      <div className="actions">
        <button className="primary" onClick={() => go('')}>Concluir</button>
        <button className="quiet" onClick={() => go('progresso')}>Ver progresso</button>
      </div>
    </main>
  )
}
