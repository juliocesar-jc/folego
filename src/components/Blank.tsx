import type { ReactNode } from 'react'
import { useStore } from '../store/store.tsx'
import { Star } from './Breath.tsx'

/** Tela que ainda não tem o que mostrar: um cartaz com o instrumento, em vez de uma página vazia. */
export function Blank({ title, children }: { title: string; children: ReactNode }) {
  const { settings: { instrument } } = useStore()
  return (
    <header className="placard field-band bleed">
      <Star of={instrument} />
      <div><h1>{title}</h1>{children}</div>
    </header>
  )
}
