import { useId, type ReactNode } from 'react'

/** Dica ao passar o mouse, focar ou tocar. */
export function Tip({ text, children }: { text: string; children: ReactNode }) {
  const id = useId()
  return (
    <span className="tip" aria-describedby={id}>
      {children}
      <span role="tooltip" id={id} className="tip-text">{text}</span>
    </span>
  )
}
