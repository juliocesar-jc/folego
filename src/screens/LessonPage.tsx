import { Back } from '../components/Back.tsx'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getAudio } from '../audio/context.ts'
import { playNotes, type Player } from '../audio/synth.ts'
import { Icon } from '../components/Icon.tsx'
import { InstrumentView } from '../components/InstrumentView.tsx'
import { Notation } from '../components/Notation.tsx'
import { lessonAfter } from '../coach/progress.ts'
import { labOf } from '../content/lab.ts'
import { cardIn, checkIn, isBaroque, nameIn, sourceIn } from '../content/barroca.ts'
import type { Lesson } from '../content/lessons.ts'
import { TechniqueCheck } from '../lab/TechniqueCheck.tsx'
import { demoAbc, demoOf } from '../music/demo.ts'
import { voicesOf } from '../music/instrument.ts'
import { Exercise } from '../practice/Exercise.tsx'
import { MicGate } from '../practice/mic.tsx'
import type { Outcome, Task } from '../practice/task.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { back, go, leap, useRoute } from '../router.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'

function taskFor({ exercise: e }: Lesson): Task {
  switch (e.kind) {
    case 'drill': return { kind: 'drill', ref: e.drill }
    case 'read': return { kind: 'read', ...(e.notes ? { notes: e.notes } : {}) }
    case 'breath': return { kind: 'breath', seconds: 60 }
    case 'tap': return { kind: 'tap', ref: e.song }
    case 'song': return { kind: 'song', ref: e.song, mode: 'learn' }
    case 'jam': return { kind: 'jam', ref: e.jam, seconds: 180 }
  }
}

interface FlowProps {
  lesson: Lesson
  header: ReactNode
  nextLabel: string
  onNext: (o: Outcome | null) => void
  /** Quem guarda o passo no endereço faz o voltar do aparelho voltar um cartão. */
  walk?: { step: number; to: (step: number) => void }
  onward?: { label: string; say: string; go: () => void } | null
}

/** Explicação em passos curtos, conferência do corpo e exercício. */
export function LessonFlow({ lesson, header, nextLabel, onNext, walk, onward }: FlowProps) {
  const [own, setOwn] = useState(0)
  const { step, to: setStep } = walk ?? { step: own, to: setOwn }
  const [checked, setChecked] = useState<number[]>([])
  const { instrument: inst } = useStore()
  const lab = labOf(lesson.id)
  const [measured, setMeasured] = useState(!lab)
  const steps = lesson.cards.length + (lesson.checklist.length ? 1 : 0)
  const task = useMemo(() => taskFor(lesson), [lesson])
  const exercise = () => setMeasured(true)
  if (step >= steps && lab && !measured) return (
    <MicGate instead={{ label: 'Seguir para o exercício', go: exercise }}>{(mic) => (
      <main className="play sound-lab">
        <header className="bar">
          {header}
          <span className="grow" />
          <button className="quiet" onClick={exercise}>Pular</button>
        </header>
        <TechniqueCheck {...lab} mic={mic} inst={inst} onDone={exercise} />
      </main>
    )}</MicGate>
  )
  if (step >= steps) return <Exercise task={task} lesson={lesson.id} header={header} nextLabel={nextLabel} onNext={onNext} {...(onward ? { onward } : {})} />

  const baroque = isBaroque(inst)
  const source = sourceIn(lesson.source, baroque)
  const card = lesson.cards[step] && cardIn(lesson.cards[step], baroque)
  return (
    <main className="play lesson-page">
      <header className="bar">
        {header}
        <span className="grow" />
        <button className="quiet" onClick={() => { exercise(); setStep(steps) }}>Já sei isso</button>
      </header>
      {card ? <CardView key={`${step}${baroque}`} card={card} /> : (
        <section className="lesson-card">
          <div className="lesson-text">
            <h1>Antes de tocar, confira</h1>
            <p>O microfone não enxerga isto, só você.</p>
            <ul className="checks">
              {lesson.checklist.map((c, i) => (
                <li key={c}>
                  <label className="keep">
                    <input type="checkbox" checked={checked.includes(i)} onChange={() => setChecked(checked.includes(i) ? checked.filter((n) => n !== i) : [...checked, i])} />
                    <span>{checkIn(c, baroque)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <footer className="lesson-nav">
        {step > 0 && <button className="quiet" onClick={() => setStep(step - 1)}>Anterior</button>}
        <ol className="segments" aria-label={`Passo ${step + 1} de ${steps}`}>{Array.from({ length: steps }, (_, i) => <li key={i} className={i < step ? 'past' : i === step ? 'now' : ''} />)}</ol>
        <button className="primary" onClick={() => setStep(step + 1)}>{step + 1 < steps ? 'Próximo' : 'Praticar'}</button>
      </footer>
      <p className="lesson-more">
        {source && <a href={source.url} target="_blank" rel="noreferrer">Fonte: {source.name}</a>}
        <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(nameIn(lesson.video, baroque))}`} target="_blank" rel="noreferrer">Buscar vídeos</a>
      </p>
    </main>
  )
}

function CardView({ card }: { card: Lesson['cards'][number] }) {
  const { instrument: inst } = useStore()
  const notes = useMemo(() => (card.demo ? demoOf(inst, card.demo) : []), [card, inst])
  const abc = useMemo(() => (card.staff ? demoAbc(inst, notes, card.staff) : null), [card, inst, notes])
  const [at, setAt] = useState<number | null>(null)
  /** Entre uma nota e outra a tecla apaga: silêncio e nota repetida também se veem. */
  const [sounding, setSounding] = useState(false)
  const rest = useRef(0)
  const player = useRef<Player | null>(null)

  const stop = useCallback(() => {
    player.current?.stop()
    player.current = null
  }, [])
  useEffect(() => () => { clearTimeout(rest.current); stop() }, [stop])

  const play = async () => {
    if (player.current) return stop()
    const context = await getAudio()
    player.current = playNotes(context, notes.map(({ play: p, from, seconds }) => ({ midi: p.midi, also: voicesOf(p).slice(1).map((v) => v.midi), from, seconds: seconds * 0.97 })), (i) => {
      setAt(i < 0 ? null : i)
      clearTimeout(rest.current)
      setSounding(i >= 0)
      if (i >= 0) rest.current = window.setTimeout(() => setSounding(false), notes[i]!.seconds * 900)
      if (i < 0) player.current = null
    })
  }
  const lit = at !== null && sounding ? voicesOf(notes[at]!.play) : []
  const first = at === null ? notes[0]?.play : undefined
  return (
    <section className={`lesson-card ${notes.length ? 'demo' : ''}`}>
      <div className="lesson-text">
        <h1>{card.title}</h1>
        <p>{card.text}</p>
        {notes.length > 0 && (
          <button className="quiet" onClick={play}><Icon name={at !== null ? 'close' : 'sound'} />{at !== null ? 'Parar' : 'Ver e ouvir'}</button>
        )}
      </div>
      {abc ? (
        <div className="lesson-staff">
          <Notation abc={abc} at={at} label={`Pauta com ${notes.map((n) => n.play.label).join(', ')}`} width={notes.length > 8 ? 560 : notes.length > 3 ? 330 : 230} />
          <InstrumentView inst={inst} lit={lit} target={first} say="Mostrando a nota do exemplo." />
        </div>
      ) : (
        <div className="harp-big">
          <InstrumentView big inst={inst} lit={lit} target={first} say="Mostrando a nota do exemplo." />
        </div>
      )}
    </section>
  )
}

/** Os passos abertos nesta visita. Quem pulou direto para o exercício subiu um degrau só, e sair precisa descer a mesma conta. */
function climbed(lesson: string, step: number): number[] {
  const KEY = 'folego:passos'
  let old: { lesson?: string; steps?: number[] } = {}
  try { old = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as typeof old } catch { /* Começa de novo. */ }
  const steps = old.lesson === lesson && step > 0 ? old.steps ?? [] : []
  const at = steps.indexOf(step)
  const now = at < 0 ? [...steps, step] : steps.slice(0, at + 1)
  try { sessionStorage.setItem(KEY, JSON.stringify({ lesson, steps: now })) } catch { /* Sem espaço, sair volta uma tela. */ }
  return now
}

export function LessonPage({ lesson }: { lesson: Lesson }) {
  const { settings, set, attempts } = useStore()
  const [, , at] = useRoute()
  const step = Math.max(0, Number(at) || 0)
  const stairs = climbed(lesson.id, step)
  const walk = {
    step,
    to: (n: number) => (stairs.includes(n) ? back(stairs.length - 1 - stairs.indexOf(n)) : go(`licao/${lesson.id}/${n}`)),
  }
  const leave = () => back(stairs.length)
  const after = lessonAfter(lesson, attempts, settings.themes[lesson.instrument])
  // Abrir a lição de um instrumento é pegar esse instrumento.
  useEffect(() => {
    if (settings.instrument !== lesson.instrument) set({ instrument: lesson.instrument })
  }, [settings.instrument, lesson.instrument, set])
  useWakeLock()
  usePracticeClock(['read', 'breath', 'tap'].includes(lesson.exercise.kind))
  if (settings.instrument !== lesson.instrument) return null
  return (
    <LessonFlow
      lesson={lesson}
      header={<><Back label="Sair da lição" leave onClick={leave} /><span className="chip">{lesson.title}</span></>}
      nextLabel="Concluir"
      onNext={leave}
      walk={walk}
      onward={after && { label: 'Próxima lição', say: `Em seguida: ${after.title}.`, go: () => leap(`licao/${after.id}`, stairs.length) }}
    />
  )
}
