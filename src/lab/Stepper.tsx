import { Icon } from '../components/Icon.tsx'

interface Props {
  label: string
  value: string
  less: string
  more: string
  atLeast: boolean
  atMost: boolean
  onStep: (by: 1 | -1) => void
}

export function Stepper({ label, value, less, more, atLeast, atMost, onStep }: Props) {
  return (
    <div className="lab-step" role="group" aria-label={label}>
      <button className="round" aria-label={less} disabled={atLeast} onClick={() => onStep(-1)}><i className="minus" aria-hidden="true" /></button>
      <p aria-live="polite"><strong>{value}</strong><span>{label}</span></p>
      <button className="round" aria-label={more} disabled={atMost} onClick={() => onStep(1)}><Icon name="plus" /></button>
    </div>
  )
}
