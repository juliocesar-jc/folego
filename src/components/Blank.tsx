import type { ReactNode } from 'react'
import { useStore } from '../store/store.tsx'
import { Showcase, SHOWCASE_EDGE } from './Showcase.tsx'

/** Tela que ainda não tem o que mostrar: o instrumento no estúdio, em vez de uma página vazia. */
export function Blank({ title, children }: { title: string; children: ReactNode }) {
  const { settings: { instrument } } = useStore()
  return (
    <header className="placard field-band bleed" style={{ background: SHOWCASE_EDGE[instrument] }}>
      <Showcase of={instrument} view="hero" />
      <div><h1>{title}</h1>{children}</div>
    </header>
  )
}
