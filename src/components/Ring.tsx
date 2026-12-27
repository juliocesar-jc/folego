import type { ReactNode } from 'react'

/** Anel de progresso, de 0 a 1. O valor também aparece escrito em volta. */
export function Ring({ value, children }: { value: number; children?: ReactNode }) {
  return (
    <span className="ring">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="20" />
        {value > 0 && <circle className="ring-on" cx="24" cy="24" r="20" pathLength="100" strokeDasharray={`${Math.min(1, value) * 100} 100`} />}
      </svg>
      <span>{children}</span>
    </span>
  )
}
