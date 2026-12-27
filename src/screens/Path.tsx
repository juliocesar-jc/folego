import { useState } from 'react'
import { lessonStates, nextLesson, playerLevel } from '../coach/progress.ts'
import { Icon } from '../components/Icon.tsx'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import { Scene } from '../components/Photo.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { Trail } from '../components/Trail.tsx'
import { COURSES, type Lesson } from '../content/lessons.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'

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
      <header className="next-up field-band bleed">
        <InstrumentPicker />
        <Scene of={inst} />
        <h1>Trilha <small>{open ? `Lição ${lessons.indexOf(open) + 1} de ${lessons.length}` : `${lessons.length} lições feitas`}</small></h1>
        {open ? <>
          <h2>{open.title}</h2>
          <p>{open.goal}</p>
          <button className="primary" onClick={() => go(`licao/${open.id}`)}><Icon name="play" fill />Começar a lição</button>
        </> : <h2>Trilha completa</h2>}
      </header>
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
            <Trail lessons={list} first={lessons.indexOf(list[0]!) + 1} states={states} onEnter={enter} />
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
