import { Icon } from '../components/Icon.tsx'

const LIMITS: [number, number] = [40, 180]
const STEP = 4

/** O andamento na batida que a mão sente: na jiga, uma batida vale semínima e meia. */
export function Tempo({ bpm, pulse, onChange }: { bpm: number; pulse: number; onChange: (bpm: number) => void }) {
  const felt = Math.round(bpm / pulse)
  const move = (by: number) => onChange(Math.max(LIMITS[0], Math.min(LIMITS[1], felt + by)) * pulse)
  return (
    <div className="tempo" role="group" aria-label="Andamento">
      <button className="round" aria-label="Mais devagar" disabled={felt <= LIMITS[0]} onClick={() => move(-STEP)}><i className="tempo-minus" aria-hidden="true" /></button>
      <p><strong>{felt}</strong> <span>bpm</span></p>
      <button className="round" aria-label="Mais rápido" disabled={felt >= LIMITS[1]} onClick={() => move(STEP)}><Icon name="plus" /></button>
    </div>
  )
}
