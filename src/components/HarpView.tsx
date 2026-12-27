import { Component, lazy, Suspense, type ReactNode } from 'react'
import { useStore } from '../store/store.tsx'
import { Harmonica } from './Harmonica.tsx'
import type { Harp3DProps } from './Harp3D.tsx'

const Harp3D = lazy(() => import('./Harp3D.tsx'))

const hasWebGL = (() => {
  let answer: boolean | null = null
  return () => {
    if (answer === null) {
      const gl = document.createElement('canvas').getContext('webgl2')
      answer = gl !== null
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    }
    return answer
  }
})()

/** Se o 3D falhar por qualquer motivo, o desenho assume sem parar o treino. */
class Fallback extends Component<{ flat: ReactNode; onFail: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  override componentDidCatch() {
    this.props.onFail()
  }
  override render() {
    return this.state.failed ? this.props.flat : this.props.children
  }
}

/** Gaita 3D quando o aparelho dá conta; desenho simples nos outros casos. */
export function HarpView(props: Omit<Harp3DProps, 'onSlow'>) {
  const { settings, set } = useStore()
  const flat = <Harmonica {...props} />
  if (settings.flatHarp || !hasWebGL()) return flat
  const giveUp = () => set({ flatHarp: true })
  return (
    <Fallback flat={flat} onFail={giveUp}>
      <Suspense fallback={flat}><Harp3D {...props} onSlow={giveUp} /></Suspense>
    </Fallback>
  )
}
