import { useState } from 'react'
import { lessonStates, nextGoal, nextLesson, playerLevel, type LessonState } from '../coach/progress.ts'
import { Icon } from '../components/Icon.tsx'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { COURSES, type Lesson } from '../content/lessons.ts'
import { INSTRUMENTS } from '../music/instrument.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'

const STATE: Record<LessonState, string> = { open: 'Próxima', ahead: 'Mais à frente', done: 'Feita', mastered: 'Dominada' }

export function Path() {
  const { attempts, instrument: { id: inst } } = useStore()
  const { levels, lessons } = COURSES[inst]
  const states = lessonStates(attempts, inst)
  const [ahead, setAhead] = useState<Lesson | null>(null)
  const open = nextLesson(attempts, inst)
  const now = playerLevel(attempts, inst)
  const enter = (l: Lesson) => (states.get(l.id) === 'ahead' ? setAhead(l) : go(`licao/${l.id}`))
  return (
    <div className="path">
      <header className="page-head"><h1>Trilha</h1><InstrumentPicker /></header>
      {inst !== 'gaita' && nextGoal(attempts) !== null && (
        <p className="card tint">Sua meta agora são as cinco músicas na gaita. Pode explorar {INSTRUMENTS[inst].the} à vontade, só não deixe a gaita parada.</p>
      )}
      {open && (
        <section className="next-up field-band bleed">
          <p>Lição {lessons.indexOf(open) + 1} de {lessons.length}</p>
          <h2>{open.title}</h2>
          <p>{open.goal}</p>
          <button className="primary" onClick={() => go(`licao/${open.id}`)}><Icon name="play" fill />Começar a lição</button>
        </section>
      )}
      {levels.map(({ level, name, text }) => {
        const list = lessons.filter((l) => l.level === level)
        const done = list.filter((l) => ['done', 'mastered'].includes(states.get(l.id)!)).length
        return (
          <details key={level} className={`level ${level === now ? 'here' : ''}`} open={level === now}>
            <summary>
              <span className="level-mark">{level}</span>
              <span><strong>{name}</strong><span>{text}</span></span>
              <small>{done} de {list.length}</small>
              <Icon name="down" />
            </summary>
            <ol className="lessons">
              {list.map((l) => {
                const state = states.get(l.id)!
                return (
                  <li key={l.id}>
                    <button className={`lesson ${state}`} onClick={() => enter(l)}>
                      <span className="lesson-mark">{state === 'done' || state === 'mastered' ? <Icon name="check" /> : lessons.indexOf(l) + 1}</span>
                      <span><strong>{l.title}</strong><span>{l.goal}</span></span>
                      <small>{STATE[state]}</small>
                      <Icon name="next" />
                    </button>
                  </li>
                )
              })}
            </ol>
          </details>
        )
      })}
      {ahead && (
        <Sheet title={`${ahead.title} fica mais à frente`} onClose={() => setAhead(null)}>
          <p>Antes dela vem “{open?.title}”. Você pode abrir mesmo assim, só pode achar mais difícil.</p>
          <div className="actions">
            {open && <button className="primary" autoFocus onClick={() => go(`licao/${open.id}`)}>Ir para “{open.title}”</button>}
            <button className="quiet" onClick={() => go(`licao/${ahead.id}`)}>Abrir assim mesmo</button>
            <button className="quiet" onClick={() => setAhead(null)}>Cancelar</button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
