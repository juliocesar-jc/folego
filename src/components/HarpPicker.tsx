import type { ReactNode } from 'react'
import { buildHarp, HARP_KEYS, type HarpKey } from '../music/harmonica.ts'

interface Props {
  value: HarpKey
  onPick: (k: HarpKey) => void
  labelledBy: string
  extra?: (k: HarpKey) => ReactNode
}

export function HarpPicker({ value, onPick, labelledBy, extra }: Props) {
  return (
    <div className="harps" role="radiogroup" aria-labelledby={labelledBy}>
      {HARP_KEYS.map((key) => {
        const { label } = buildHarp(key)
        return (
          <label key={key} className="harp-card">
            <input type="radio" name="harp" value={key} checked={key === value} onChange={() => onPick(key)} />
            <span className="harp-letter">{label.letter}</span>
            <span className="harp-name">{label.name}</span>
            {extra?.(key)}
          </label>
        )
      })}
    </div>
  )
}
