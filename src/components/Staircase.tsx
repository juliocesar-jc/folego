import { bestAt, STEPS, type Climb } from '../practice/ladder.ts'
import './staircase.css'

/** A escada de andamentos: os degraus vencidos ficam cheios, o de agora fica aceso. */
export function Staircase({ climb, bpm }: { climb: Climb; bpm: number }) {
  const at = climb.step
  return (
    <div className="stairs" role="img" aria-label={climb.done ? `Escada completa, até ${Math.round(bpm)} bpm` : `Degrau ${at + 1} de ${STEPS.length}, ${Math.round(bpm * STEPS[at]!)} bpm`}>
      {STEPS.map((part, i) => {
        const best = bestAt(climb, i)
        const state = i === at && !climb.done ? 'now' : best !== null && best >= 85 ? 'climbed' : ''
        return (
          <span key={part} className={`stair ${state}`} style={{ '--rise': (i + 1) / STEPS.length } as React.CSSProperties}>
            <b>{Math.round(bpm * part)}</b>
            <i>{best !== null && <small>{best}</small>}</i>
          </span>
        )
      })}
    </div>
  )
}
