import { useState } from 'react'
import { dueLesson } from '../coach/plan.ts'
import { lessonStates, nextLesson, playerLevel } from '../coach/progress.ts'
import { Icon } from '../components/Icon.tsx'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { LessonArt } from '../components/BlockArt.tsx'
import { Prop } from '../components/Prop.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { ThemeShelf } from '../components/ThemeShelf.tsx'
import { Trail } from '../components/Trail.tsx'
import { COURSES, type Lesson } from '../content/lessons.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'

export function Path() {
  const { attempts, instrument, coach } = useStore()
  const inst = instrument.id
  const { levels, lessons } = COURSES[inst]
  const states = lessonStates(attempts, inst)
  const [ahead, setAhead] = useState<Lesson | null>(null)
  const open = nextLesson(attempts, inst)
  const now = playerLevel(attempts, inst)
  // Quem segue um tema vê a próxima lição dele primeiro. A trilha principal continua logo abaixo.
  const { lesson: due, theme } = dueLesson(coach)
  const enter = (l: Lesson) => (states.get(l.id) === 'ahead' ? setAhead(l) : go(`licao/${l.id}`))
  return (
    <div className="path">
      <header className="next-up field-band bleed">
        <InstrumentPicker />
        <h1>{theme ? theme.name : 'Trilha'} <small>{theme && due ? `Lição ${theme.lessons.indexOf(due.id) + 1} de ${theme.lessons.length}` : open ? `Lição ${lessons.indexOf(open) + 1} de ${lessons.length}` : `${lessons.length} lições feitas`}</small></h1>
        {due ? <>
          <h2>{due.title}</h2>
          <p>{due.goal}</p>
          <div className="actions">
            <button className="primary" onClick={() => go(`licao/${due.id}`)}>Começar a lição</button>
            {theme && <button className="quiet" onClick={() => go(`tema/${theme.id}`)}>Ver o tema</button>}
          </div>
          <div className="next-art" aria-hidden="true"><LessonArt key={due.id} lesson={due} inst={instrument} /></div>
        </> : <><h2>Trilha completa</h2><div className="next-art" aria-hidden="true"><Prop of="trofeu" /></div></>}
      </header>
      <ThemeShelf />
      <h2>Trilha principal</h2>
      {levels.map(({ level, name, text }) => {
        const list = lessons.filter((l) => l.level === level)
        const done = list.filter((l) => ['done', 'mastered'].includes(states.get(l.id)!)).length
        return (
          <details key={level} className={`level ${level === now ? 'here' : ''}`} open={done < list.length}>
            <summary>
              <span className="level-mark">{level}</span>
              <span><strong>{name}</strong><span>{text}</span></span>
              <span className="level-count"><small>{done} de {list.length}</small><i style={{ '--part': done / list.length } as React.CSSProperties} /></span>
              <Icon name="down" />
            </summary>
            <Trail lessons={list} inst={instrument} first={lessons.indexOf(list[0]!) + 1} states={states} onEnter={enter} />
          </details>
        )
      })}
      {ahead && (
        <Sheet title={`${ahead.title} fica mais à frente`} onClose={() => setAhead(null)}>
          <p>Antes dela vem “{open?.title}”. Você pode abrir mesmo assim, só pode achar mais difícil.</p>
          <div className="actions">
            {open && <button className="primary" autoFocus onClick={() => { setAhead(null); go(`licao/${open.id}`) }}>Ir para “{open.title}”</button>}
            <button className="quiet" onClick={() => { setAhead(null); go(`licao/${ahead.id}`) }}>Abrir assim mesmo</button>
            <button className="quiet" onClick={() => setAhead(null)}>Cancelar</button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
